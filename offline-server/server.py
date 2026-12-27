
import base64
import getpass
import hashlib
import hmac
import ipaddress
import json
import os
import secrets
import shutil
import socket
import ssl
import sys
import threading
from datetime import date, datetime, timedelta, timezone
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from math import gcd
from urllib.parse import urlparse, parse_qs


if os.path.dirname(os.path.abspath(__file__)) not in sys.path:
    sys.path.append(os.path.dirname(os.path.abspath(__file__)))
import notfall_kopie
import tag_server

TEST = os.environ.get("QRK_TEST") == "1"


TAGMODUS = not (TEST and os.environ.get("QRK_KETTE") == "1")

MUSTER = not (TEST and os.environ.get("QRK_MUSTER") == "0")
VERSION_ECHT = os.environ.get("QRK_VERSION", "").strip()


STUNDEN = 30 * 24 if TEST else 2 * 365 * 24
LEBEN_STUNDEN = 24
STUNDE_MS = 3600000
RUNDEN = 600000
ADMIN_PW_MIN = 12
ZERT_TAGE = 800

PORT_HTTP = int(os.environ.get("QRK_PORT_HTTP", 9380 if TEST else 8280))
PORT_HTTPS = int(os.environ.get("QRK_PORT_HTTPS", 9743 if TEST else 8643))
PORT_CODES = int(os.environ.get("QRK_PORT_CODES", 9744 if TEST else 8644))
ORDNER = os.path.dirname(os.path.abspath(__file__))
APP = os.path.join(ORDNER, "app")
CODES = os.path.join(ORDNER, "codes")
GERAETE_APPS_ORDNER = os.path.join(ORDNER, "geraete_apps")
GERAETE_APPS = {"tresor": 8645, "kamera": 8646, "dokumente": 8647, "notizen": 8648, "diktat": 8649,
                "adressen": 8650, "kalender": 8651, "krypto": 8653, "rechner": 8654, "center": 8656, "pgp": 8657}
if TEST:
    GERAETE_APPS = {n: p + 1100 for n, p in GERAETE_APPS.items()}
GERAETE_APP_ENDUNGEN = {".html", ".js", ".css", ".png", ".webmanifest"}
GEMEINSAM_AUS_APP = {"/gemeinsam/monolith.js": "monolith.js", "/gemeinsam/strichschrift.js": "strichschrift.js", "/lib/jsQR.js": "lib/jsQR.js",
                     "/gemeinsam/codec_goldmuster.js": "codec_goldmuster.js",
                     "/lib/zxing-reader.js": "lib/zxing-reader.js", "/lib/zxing-wasm-daten.js": "lib/zxing-wasm-daten.js",
                     "/lib/qrcode.js": "lib/qrcode.js", "/start/start-750x1334.png": "start/start-750x1334.png",
                     "/start/start-640x1136.png": "start/start-640x1136.png", "/start/start-1242x2208.png": "start/start-1242x2208.png"}

APP_EIGEN_AUS_APP = {"center": {"/gemeinsam/qrpack.js": "qrpack.js"}, "kamera": {"/gemeinsam/fotostudio.js": "fotostudio.js"},
                     "adressen": {"/gemeinsam/qrfeld.js": ("zusatz", "qrfeld.js")}, "krypto": {"/gemeinsam/qrfeld.js": ("zusatz", "qrfeld.js")}}

def _eigen_ort(ziel):

    return (os.path.join(GERAETE_APPS_ORDNER, ziel[0]), ziel[1]) if isinstance(ziel, tuple) else (APP, ziel)

def geraete_app_datei(name, weg):

    if weg in GEMEINSAM_AUS_APP:
        return APP, GEMEINSAM_AUS_APP[weg]
    if weg in APP_EIGEN_AUS_APP.get(name, {}):
        return _eigen_ort(APP_EIGEN_AUS_APP[name][weg])
    if weg.startswith("/gemeinsam/"):
        ordner, datei = os.path.join(GERAETE_APPS_ORDNER, "gemeinsam"), weg[len("/gemeinsam/"):]
    else:
        ordner, datei = os.path.join(GERAETE_APPS_ORDNER, name), (weg[1:] or "index.html")
    if "/" in datei or "\\" in datei or ".." in datei or os.path.splitext(datei)[1] not in GERAETE_APP_ENDUNGEN:
        return None
    import re as _re
    if not _re.match(r"^[A-Za-z0-9_.-]+$", datei):
        return None
    return (ordner, datei) if os.path.isfile(os.path.join(ordner, datei)) else None
CODES_DATEIEN = {
    "/": (CODES, "index.html"), "/index.html": (CODES, "index.html"), "/codes.js": (CODES, "codes.js"), "/codes.css": (CODES, "codes.css"),
    "/sw.js": (CODES, "sw.js"), "/manifest.webmanifest": (CODES, "manifest.webmanifest"), "/icon-180.png": (CODES, "icon-180.png"),
    "/icon-512.png": (CODES, "icon-512.png"), "/monolith.js": (APP, "monolith.js"), "/strichschrift.js": (APP, "strichschrift.js"),
    "/sperre.js": (os.path.join(ORDNER, "geraete_apps", "gemeinsam"), "sperre.js"),

    "/sperre.css": (os.path.join(ORDNER, "geraete_apps", "gemeinsam"), "sperre.css"), "/kipp.js": (os.path.join(ORDNER, "geraete_apps", "gemeinsam"), "kipp.js"),
    "/sperre_en.js": (os.path.join(ORDNER, "geraete_apps", "gemeinsam"), "sperre_en.js"), "/sperre_i18n.js": (os.path.join(ORDNER, "geraete_apps", "gemeinsam"), "sperre_i18n.js"),
    "/codec_goldmuster.js": (APP, "codec_goldmuster.js"),
    "/lader.js": (os.path.join(ORDNER, "geraete_apps", "gemeinsam"), "lader.js"),
    "/zeichen.png": (CODES, "zeichen.png"),
    "/lib/jsQR.js": (APP, "lib/jsQR.js"), "/start/start-750x1334.png": (APP, "start/start-750x1334.png"),
    "/start/start-640x1136.png": (APP, "start/start-640x1136.png"), "/start/start-1242x2208.png": (APP, "start/start-1242x2208.png"),
}
if TEST and os.environ.get("QRK_APP"):
    APP = os.path.abspath(os.environ["QRK_APP"])
DATEN = os.environ.get("QRK_DATEN") or (os.path.join(ORDNER, "TEST", "daten") if TEST else os.path.join(ORDNER, "daten"))


UPDATES = os.environ.get("QRK_UPDATES") or (os.path.join(ORDNER, "TEST", "daten_updates") if TEST else os.path.join(ORDNER, "daten_updates"))
WERKSTATT = os.path.join(ORDNER, "werkstatt")
TRESOR = os.path.join(DATEN, "tresor.json")
CA_PRAEFIX = "OffKey TEST " if TEST else "OffKey Codec "


APP_DATEIEN = {
    "/": ("index.html", "text/html; charset=utf-8"),
    "/index.html": ("index.html", "text/html; charset=utf-8"),
    "/app.js": ("app.js", "text/javascript; charset=utf-8"),
    "/style.css": ("style.css", "text/css; charset=utf-8"),
    "/sw.js": ("sw.js", "text/javascript; charset=utf-8"),
    "/manifest.webmanifest": ("manifest.webmanifest", "application/manifest+json"),
    "/icon-180.png": ("icon-180.png", "image/png"),
    "/icon-512.png": ("icon-512.png", "image/png"),
    "/lib/qrcode.js": ("lib/qrcode.js", "text/javascript; charset=utf-8"),
    "/lib/jsQR.js": ("lib/jsQR.js", "text/javascript; charset=utf-8"),
    "/start/start-640x1136.png": ("start/start-640x1136.png", "image/png"),
    "/start/start-750x1334.png": ("start/start-750x1334.png", "image/png"),
    "/start/start-1242x2208.png": ("start/start-1242x2208.png", "image/png"),
    "/start/start-1125x2436.png": ("start/start-1125x2436.png", "image/png"),
    "/start/start-828x1792.png": ("start/start-828x1792.png", "image/png"),
    "/start/start-1242x2688.png": ("start/start-1242x2688.png", "image/png"),
    "/start/start-1080x2340.png": ("start/start-1080x2340.png", "image/png"),
    "/start/start-1170x2532.png": ("start/start-1170x2532.png", "image/png"),
    "/start/start-1284x2778.png": ("start/start-1284x2778.png", "image/png"),
    "/start/start-1179x2556.png": ("start/start-1179x2556.png", "image/png"),
    "/start/start-1290x2796.png": ("start/start-1290x2796.png", "image/png"),
}

sperre = threading.Lock()
ERLAUBTE_HOSTS = set()


def jetzt_ms():
    return int(datetime.now(timezone.utc).timestamp() * 1000)


def b64u(b):
    return base64.urlsafe_b64encode(b).rstrip(b"=").decode("ascii")


def jetzt_stunde():
    return jetzt_ms() // STUNDE_MS


def kette_weiter(k):

    return hmac.new(k, b"QRK kette", hashlib.sha256).digest()


def von_b64u(s):
    return base64.urlsafe_b64decode(s + "=" * (-len(s) % 4))
def neue_kette():
    return {"start_stunde": jetzt_stunde(), "b": 0, "saat": b64u(secrets.token_bytes(32)), "ende": STUNDEN - 1}


def _tresor_schluessel(passwort, salz):
    k = hashlib.pbkdf2_hmac("sha256", passwort.encode("utf-8"), salz, RUNDEN, 64)
    return k[:32], k[32:]


def _strom(k, nonce, laenge):
    aus = bytearray()
    zaehler = 0
    while len(aus) < laenge:
        aus += hmac.new(k, nonce + zaehler.to_bytes(8, "big"), hashlib.sha256).digest()
        zaehler += 1
    return bytes(aus[:laenge])
class Tresor:
    def __init__(self):
        self.inhalt = None
        self.salz = None
        self.k_enc = None
        self.k_mac = None
        self.fertig = False

    def ersetzen(self, inhalt, salz, k_enc, k_mac):

        if os.path.exists(TRESOR):
            shutil.copy2(TRESOR, os.path.join(DATEN, "tresor_vorher_%s.json" % datetime.now().strftime("%Y-%m-%d_%H%M%S")))
        self.inhalt, self.salz, self.k_enc, self.k_mac = inhalt, salz, k_enc, k_mac
        self.speichern()
        self.fertig = True

    def anlegen(self, passwort):
        self.salz = secrets.token_bytes(16)
        self.k_enc, self.k_mac = _tresor_schluessel(passwort, self.salz)
        print("  Erzeuge Schluesselkette fuer %d Stunden ..." % STUNDEN, flush=True)
        self.inhalt = {
            "version": 2,
            "erstellt": datetime.now().strftime("%d.%m.%Y %H:%M"),
            "kette": neue_kette(),
            "zert": None,
        }
        self.speichern()

    def oeffnen(self, passwort):
        with open(TRESOR, "r", encoding="utf-8") as f:
            roh = json.load(f)
        salz = base64.b64decode(roh["salz"])
        nonce = base64.b64decode(roh["nonce"])
        chiffrat = base64.b64decode(roh["chiffrat"])
        k_enc, k_mac = _tresor_schluessel(passwort, salz)
        soll = hmac.new(k_mac, salz + nonce + chiffrat, hashlib.sha256).digest()
        if not hmac.compare_digest(soll, base64.b64decode(roh["mac"])):
            return False
        klar = bytes(a ^ b for a, b in zip(chiffrat, _strom(k_enc, nonce, len(chiffrat))))
        self.inhalt = json.loads(klar.decode("utf-8"))
        self.salz, self.k_enc, self.k_mac = salz, k_enc, k_mac
        return True

    def speichern(self):
        if self.fertig:
            return
        os.makedirs(DATEN, exist_ok=True)
        klar = json.dumps(self.inhalt, separators=(",", ":")).encode("utf-8")
        nonce = secrets.token_bytes(16)
        chiffrat = bytes(a ^ b for a, b in zip(klar, _strom(self.k_enc, nonce, len(klar))))
        mac = hmac.new(self.k_mac, self.salz + nonce + chiffrat, hashlib.sha256).digest()
        roh = {
            "hinweis": "OffKey-Codec Tresor - verschluesselt mit dem Admin-Passwort. Nicht bearbeiten.",
            "salz": base64.b64encode(self.salz).decode(),
            "nonce": base64.b64encode(nonce).decode(),
            "chiffrat": base64.b64encode(chiffrat).decode(),
            "mac": base64.b64encode(mac).decode(),
        }
        tmp = TRESOR + ".tmp"
        with open(tmp, "w", encoding="utf-8") as f:
            json.dump(roh, f)
        os.replace(tmp, TRESOR)


    def kette_bereitstellen(self):

        if "kette" in self.inhalt:
            return False
        self.inhalt["kette"] = neue_kette()
        self.inhalt.pop("wochen", None)
        self.inhalt.pop("start_tag", None)
        self.inhalt["version"] = 2
        self.speichern()
        return True

    def aktuelle_stunde(self):
        return jetzt_stunde() - self.inhalt["kette"]["start_stunde"]

    def aufraeumen(self):

        k = self.inhalt["kette"]
        ziel = min(self.aktuelle_stunde() - LEBEN_STUNDEN, k["ende"] + 1)
        if k["b"] >= ziel:
            return 0
        saat = von_b64u(k["saat"])
        n = ziel - k["b"]
        for _ in range(n):
            saat = kette_weiter(saat)
        k["b"], k["saat"] = ziel, b64u(saat)
        self.speichern()
        return n

    def paket(self):
        k = self.inhalt["kette"]
        return {"start_stunde": k["start_stunde"], "b": k["b"], "saat": k["saat"], "ende": k["ende"],
                "stunde": self.aktuelle_stunde()}

    def abgelaufen(self):
        return self.aktuelle_stunde() > self.inhalt["kette"]["ende"]

    def ende_text(self):
        k = self.inhalt["kette"]
        ms = (k["start_stunde"] + k["ende"] + 1) * STUNDE_MS
        return datetime.fromtimestamp(ms / 1000).strftime("%d.%m.%Y %H:%M")


tresor = Tresor()


KLEINE_PRIMZAHLEN = [p for p in range(3, 2000) if all(p % q for q in range(2, int(p ** .5) + 1))]


def _ist_prim(n):
    for p in KLEINE_PRIMZAHLEN:
        if n % p == 0:
            return n == p
    d, r = n - 1, 0
    while d % 2 == 0:
        d //= 2
        r += 1
    for _ in range(40):
        a = secrets.randbelow(n - 3) + 2
        x = pow(a, d, n)
        if x in (1, n - 1):
            continue
        for _ in range(r - 1):
            x = pow(x, 2, n)
            if x == n - 1:
                break
        else:
            return False
    return True


def _primzahl(bits, e):
    while True:
        c = secrets.randbits(bits) | (1 << (bits - 1)) | (1 << (bits - 2)) | 1
        if gcd(c - 1, e) == 1 and _ist_prim(c):
            return c


def rsa_schluessel(bits=2048):
    e = 65537
    while True:
        p, q = _primzahl(bits // 2, e), _primzahl(bits // 2, e)
        if p != q:
            break
    n = p * q
    d = pow(e, -1, (p - 1) * (q - 1))
    return {"n": n, "e": e, "d": d, "p": p, "q": q}


def _laenge(n):
    if n < 128:
        return bytes([n])
    b = n.to_bytes((n.bit_length() + 7) // 8, "big")
    return bytes([0x80 | len(b)]) + b


def _tlv(tag, inhalt):
    return bytes([tag]) + _laenge(len(inhalt)) + inhalt


def d_int(i):
    return _tlv(0x02, i.to_bytes(i.bit_length() // 8 + 1, "big"))

def d_seq(*teile):
    return _tlv(0x30, b"".join(teile))


def d_set(*teile):
    return _tlv(0x31, b"".join(teile))


def d_oid(text):
    z = [int(t) for t in text.split(".")]
    aus = bytearray([40 * z[0] + z[1]])
    for wert in z[2:]:
        stuecke = [wert & 0x7F]
        wert >>= 7
        while wert:
            stuecke.append(0x80 | (wert & 0x7F))
            wert >>= 7
        aus += bytes(reversed(stuecke))
    return _tlv(0x06, bytes(aus))


D_NULL = b"\x05\x00"
D_WAHR = b"\x01\x01\xff"


def d_bits(b, ungenutzt=0):
    return _tlv(0x03, bytes([ungenutzt]) + b)


def d_oktette(b):
    return _tlv(0x04, b)


def d_utf8(text):
    return _tlv(0x0C, text.encode("utf-8"))


def d_zeit(t):
    return _tlv(0x17, t.strftime("%y%m%d%H%M%SZ").encode("ascii"))


def d_name(cn):
    return d_seq(d_set(d_seq(d_oid("2.5.4.3"), d_utf8(cn))))


def d_erweiterung(oid, wert, kritisch=False):
    return d_seq(d_oid(oid), D_WAHR if kritisch else b"", d_oktette(wert))


OID_SHA256_RSA = "1.2.840.113549.1.1.11"
OID_RSA = "1.2.840.113549.1.1.1"
DIGEST_INFO_SHA256 = bytes.fromhex("3031300d060960864801650304020105000420")


def _rsa_oeffentlich_der(k):
    return d_seq(d_int(k["n"]), d_int(k["e"]))


def _schluessel_id(k):
    return hashlib.sha1(_rsa_oeffentlich_der(k)).digest()


def _rsa_signieren(daten, k):
    laenge = (k["n"].bit_length() + 7) // 8
    t = DIGEST_INFO_SHA256 + hashlib.sha256(daten).digest()
    em = b"\x00\x01" + b"\xff" * (laenge - len(t) - 3) + b"\x00" + t
    return pow(int.from_bytes(em, "big"), k["d"], k["n"]).to_bytes(laenge, "big")


def _zertifikat(subjekt_cn, aussteller_cn, schluessel, signierer, erweiterungen):
    alg = d_seq(d_oid(OID_SHA256_RSA), D_NULL)
    spki = d_seq(d_seq(d_oid(OID_RSA), D_NULL), d_bits(_rsa_oeffentlich_der(schluessel)))
    jetzt = datetime.now(timezone.utc).replace(microsecond=0)
    tbs = d_seq(
        _tlv(0xA0, d_int(2)),
        d_int(secrets.randbits(127) | (1 << 126)),
        alg,
        d_name(aussteller_cn),
        d_seq(d_zeit(jetzt - timedelta(days=1)), d_zeit(jetzt + timedelta(days=ZERT_TAGE))),
        d_name(subjekt_cn),
        spki,
        _tlv(0xA3, d_seq(*erweiterungen)),
    )
    return d_seq(tbs, alg, d_bits(_rsa_signieren(tbs, signierer)))


def _pem(der, art):
    b = base64.b64encode(der).decode("ascii")
    zeilen = [b[i:i + 64] for i in range(0, len(b), 64)]
    return "-----BEGIN %s-----\n%s\n-----END %s-----\n" % (art, "\n".join(zeilen), art)
def _rsa_privat_pem(k):
    der = d_seq(d_int(0), d_int(k["n"]), d_int(k["e"]), d_int(k["d"]), d_int(k["p"]), d_int(k["q"]),
                d_int(k["d"] % (k["p"] - 1)), d_int(k["d"] % (k["q"] - 1)),
                d_int(pow(k["q"], -1, k["p"])))
    return _pem(der, "RSA PRIVATE KEY")


def zertifikate_erzeugen(ips):


    ca_name = CA_PRAEFIX + datetime.now().strftime("%d.%m.%Y %H.%M")
    ca = rsa_schluessel()
    server = rsa_schluessel()
    ca_id, server_id = _schluessel_id(ca), _schluessel_id(server)

    ip_bytes = [ipaddress.ip_address(ip).packed for ip in ips]
    erlaubt = b"".join(d_seq(_tlv(0x87, b + b"\xff\xff\xff\xff")) for b in ip_bytes)
    erlaubt += d_seq(_tlv(0x82, b"invalid"))

    ca_der = _zertifikat(ca_name, ca_name, ca, ca, [
        d_erweiterung("2.5.29.19", d_seq(D_WAHR), kritisch=True),
        d_erweiterung("2.5.29.15", d_bits(b"\x06", 1), kritisch=True),
        d_erweiterung("2.5.29.14", d_oktette(ca_id)),
        d_erweiterung("2.5.29.30", d_seq(_tlv(0xA0, erlaubt)), kritisch=True),
    ])
    server_der = _zertifikat("OffKey Codec Server", ca_name, server, ca, [
        d_erweiterung("2.5.29.19", d_seq(), kritisch=True),
        d_erweiterung("2.5.29.15", d_bits(b"\xa0", 5), kritisch=True),
        d_erweiterung("2.5.29.37", d_seq(d_oid("1.3.6.1.5.5.7.3.1"))),
        d_erweiterung("2.5.29.17", d_seq(*[_tlv(0x87, b) for b in ip_bytes])),
        d_erweiterung("2.5.29.14", d_oktette(server_id)),
        d_erweiterung("2.5.29.35", d_seq(_tlv(0x80, ca_id))),
    ])
    ca.clear()
    return {
        "ips": sorted(ips),
        "erstellt_ms": jetzt_ms(),
        "ca_der": base64.b64encode(ca_der).decode(),
        "kette_pem": _pem(server_der, "CERTIFICATE") + _pem(ca_der, "CERTIFICATE"),
        "schluessel_pem": _rsa_privat_pem(server),
    }

def lan_adressen():
    ips = set()
    try:
        for info in socket.getaddrinfo(socket.gethostname(), None, socket.AF_INET):
            ips.add(info[4][0])
    except OSError:
        pass
    try:
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        s.connect(("10.255.255.255", 1))
        ips.add(s.getsockname()[0])
        s.close()
    except OSError:
        pass
    gut = []
    for ip in ips:
        a = ipaddress.ip_address(ip)
        if a.is_private and not a.is_loopback and not a.is_link_local:
            gut.append(ip)
    return sorted(gut)


def ssl_kontext(zert):
    kontext = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
    kontext.minimum_version = ssl.TLSVersion.TLSv1_2
    for alt in os.listdir(DATEN):
        if alt.startswith("_tmp_") and alt.endswith(".pem"):
            try: os.remove(os.path.join(DATEN, alt))
            except OSError: pass
    pfad = os.path.join(DATEN, "_tmp_%s.pem" % secrets.token_hex(8))
    try:
        with open(pfad, "w", encoding="ascii") as f:
            f.write(zert["kette_pem"] + zert["schluessel_pem"])
        kontext.load_cert_chain(pfad)
    finally:
        os.remove(pfad)
    return kontext


EINSTIEG = """<!doctype html>
<html lang="de"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>OFFK3Y-Codec einrichten</title>
<style>
 body{margin:0;background:#000;color:#ddd;font:17px/1.5 system-ui,-apple-system,sans-serif}
 main{max-width:560px;margin:0 auto;padding:24px 16px 60px}
 h1{font-size:24px;color:#fff;margin:0 0 6px}
 h2{font-size:18px;color:#fff;margin:28px 0 6px}
 .n{display:inline-block;width:28px;height:28px;border-radius:50%%;background:#fff;color:#000;
    text-align:center;font-weight:700;line-height:28px;margin-right:8px}
 a.knopf{display:block;text-align:center;padding:14px;margin:12px 0;border-radius:6px;
    background:#fff;color:#000;font-weight:700;text-decoration:none}
 .hinweis{color:#999;font-size:15px}
 .warnung{color:#ff8a80;font-size:15px;border-left:3px solid #ff5a4e;padding-left:10px}
 code{background:#222;padding:1px 5px;border-radius:3px;color:#fff}
</style></head><body><main>
<h1>OFFK3Y-Codec einrichten</h1>
<p class="hinweis">Mit <b>Safari</b> &ouml;ffnen. Etwa 3 Minuten. Das WLAN erst verlassen, wenn Schritt 5 fertig ist.</p>

<h2><span class="n">1</span>Zertifikat laden</h2>
<a class="knopf" href="/offkey-codec.crt">Zertifikat laden</a>
<p>Es kommt die Frage <i>&bdquo;&hellip; ein Konfigurationsprofil zu laden. M&ouml;chtest du dies zulassen?&ldquo;</i><br>
&rarr; <b>Zulassen</b> tippen &rarr; dann <b>Schlie&szlig;en</b>.</p>
<p class="warnung">Nicht &bdquo;Ignorieren&ldquo; w&auml;hlen &ndash; sonst passiert nichts. Aus Versehen ignoriert? Einfach den Knopf nochmal antippen.</p>

<h2><span class="n">2</span>Zertifikat installieren</h2>
<p><b>Einstellungen</b> &rarr; oben <b>Profil geladen</b> &rarr; <b>Installieren</b> &rarr; Code &rarr; <b>Installieren</b> &rarr; <b>Fertig</b>.</p>

<h2><span class="n">3</span>Zertifikat vertrauen</h2>
<p><b>Einstellungen</b> &rarr; <b>Allgemein</b> &rarr; <b>Info</b> &rarr; ganz unten <b>Zertifikatsvertrauenseinstellungen</b>
&rarr; Schalter bei <code>%(ca_name)s</code> <b>einschalten</b> &rarr; <b>Fortfahren</b>.</p>

<h2><span class="n">4</span>App &ouml;ffnen und auf den Home-Bildschirm legen</h2>
<a class="knopf" href="https://%(host)s:%(port)d/">App &ouml;ffnen</a>
<p>Dort unten auf <b>Teilen</b> (Quadrat mit Pfeil) &rarr; <b>Zum Home-Bildschirm</b> &rarr; <b>Hinzuf&uuml;gen</b>.</p>

<h2><span class="n">5</span>Vom Home-Bildschirm starten</h2>
<p>Das neue Symbol <b>OFFK3Y-Codec</b> antippen &rarr; <b>Schl&uuml;ssel holen</b> per QR-Film am Werkstatt-Laptop (Werkstatt &rarr; &bdquo;Neuer Schl&uuml;ssel&ldquo;, Pr&uuml;fzahl vergleichen). Danach kann das Handy weitergegeben werden: Name und <b>Muster</b> (mind. 14 K&auml;stchen, zweimal wischen) legt der Besitzer selbst fest &mdash; ohne Laptop.
Danach braucht die App nie wieder ein Netz.</p>

<h2><span class="n">6</span>App &bdquo;2FA-App&ldquo; (Anmelde-Codes) dazulegen</h2>
<a class="knopf" href="https://%(host)s:%(codes_port)d/">2FA-App &ouml;ffnen</a>
<p>Unten auf <b>Teilen</b> &rarr; <b>Zum Home-Bildschirm</b> &rarr; <b>Hinzuf&uuml;gen</b>. Beim ersten Start legt der Besitzer seine <b>geheime T&uuml;r</b> fest (2 K&auml;stchen). Braucht danach nie wieder ein Netz.</p>

<h2><span class="n">7</span>Weitere Apps dazulegen</h2>
<p>Jede App einzeln &ouml;ffnen &rarr; <b>Teilen</b> &rarr; <b>Zum Home-Bildschirm</b> &rarr; <b>Hinzuf&uuml;gen</b>, dann zur&uuml;ck auf diese Seite.</p>
%(weitere_apps)s

<p class="hinweis" style="margin-top:32px">Ist die App eingerichtet, kann das Zertifikat wieder gel&ouml;scht werden
(Einstellungen &rarr; Allgemein &rarr; VPN &amp; Ger&auml;teverwaltung). Die App l&auml;uft trotzdem weiter.</p>
</main></body></html>
"""


SCHUTZ_REGEL = "default-src 'self'; script-src 'self' 'unsafe-eval' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; media-src 'self' blob:; connect-src 'self'; worker-src 'self'; manifest-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'"


APP_NAMEN = {"tresor": "Tresor", "kamera": "Kamera", "dokumente": "Dokumente", "notizen": "Notizen", "diktat": "Diktat",
             "adressen": "Adressen", "kalender": "Kalender", "krypto": "Krypto", "rechner": "Rechner", "center": "Center", "pgp": "PGP"}


def weitere_apps_links(host):
    teile = []
    for name, port in GERAETE_APPS.items():
        if os.path.isfile(os.path.join(GERAETE_APPS_ORDNER, name, "index.html")):
            teile.append('<a class="knopf" href="https://%s:%d/">%s &ouml;ffnen</a>' % (host, port, APP_NAMEN.get(name, name)))
    return "\n".join(teile) or "<p class=\"hinweis\">(noch keine)</p>"

GERAETE_APPS_MIT_WASM = {"pgp"}

SCHUTZ_CODES = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; media-src 'self' blob:; connect-src 'self'; worker-src 'self'; manifest-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'"


class Anfrage(BaseHTTPRequestHandler):
    server_version = "OffKey-Codec"
    sys_version = ""
    timeout = 30

    def _senden(self, code, typ, roh, extra=None):
        self.send_response(code)
        self.send_header("Content-Type", typ)
        self.send_header("Content-Length", str(len(roh)))
        self.send_header("Cache-Control", "no-cache")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("X-Frame-Options", "DENY")
        self.send_header("Referrer-Policy", "no-referrer")
        if typ.startswith("text/html"):
            ga = getattr(self.server, "geraet_app", None)
            self.send_header("Content-Security-Policy", SCHUTZ_CODES if (getattr(self.server, "ist_codes", False) or (ga and ga not in GERAETE_APPS_MIT_WASM)) else SCHUTZ_REGEL)
        for k, v in (extra or {}).items():
            self.send_header(k, v)
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(roh)

    def _json(self, daten, code=200):
        self._senden(code, "application/json; charset=utf-8",
                     json.dumps(daten).encode("utf-8"), {"Cache-Control": "no-store"})

    def _app_datei(self, weg):
        name, typ = app_datei_erlaubt(weg)
        self._senden(200, typ, app_inhalt(name))


    def _loopback(self):
        return self.client_address[0] in ("127.0.0.1", "::1")

    def _eigene_seite(self):

        sfs = (self.headers.get("Sec-Fetch-Site") or "").lower()
        if sfs and sfs not in ("same-origin", "none"):
            return False
        origin = self.headers.get("Origin")
        if origin is not None and urlparse(origin).netloc.lower() != (self.headers.get("Host") or "").lower():
            return False
        return True

    def _host_ok(self, host):
        return host in ERLAUBTE_HOSTS or (self._loopback() and host in ("localhost", "127.0.0.1"))

    def _werkstatt_datei(self, weg):

        name = weg[len("/werkstatt/"):] or "index.html"
        endung = os.path.splitext(name)[1].lower()
        if ".." in name or "\\" in name or endung not in DATEI_TYPEN:
            return False
        voll = os.path.realpath(os.path.join(WERKSTATT, name))
        if not voll.startswith(os.path.realpath(WERKSTATT) + os.sep) or not os.path.isfile(voll):
            return False
        with open(voll, "rb") as f:
            self._senden(200, DATEI_TYPEN[endung], f.read(), {"Cache-Control": "no-store"})
        return True

    def _tag_post(self, erlaubt):

        weg = urlparse(self.path).path


        if not erlaubt(weg):
            self._senden(404, "text/plain; charset=utf-8", "nicht gefunden".encode())
            return
        if weg.startswith("/w/api/") and not tag_server.sperre_erlaubt(weg, "POST"):
            self._json(tag_server.SPERRE_ANTWORT, 423)
            return
        try:
            laenge = int(self.headers.get("Content-Length") or 0)
        except ValueError:
            laenge = -1
        if laenge < 0 or laenge > 1024 * 1024:
            self._json({"ok": False, "fehler": "Anfrage zu gross"}, 413)
            return
        if weg.startswith("/w/api/") and (not (self.headers.get("Content-Type") or "").lower().startswith("application/json")
                                          or self.headers.get("X-Werkstatt") != "1"):
            self._json({"ok": False, "fehler": "ungueltige Daten"}, 400)
            return
        try:
            daten = json.loads(self.rfile.read(laenge).decode("utf-8") or "{}")
            if not isinstance(daten, dict):
                raise ValueError
        except Exception:
            self._json({"ok": False, "fehler": "ungueltige Daten"}, 400)
            return
        erg = tag_server.post(weg, daten)
        if erg is None:
            self._senden(404, "text/plain; charset=utf-8", "nicht gefunden".encode())
        else:
            self._json(erg[1], erg[0])

    def do_POST(self):
        tls = self.server.ist_tls
        host = (self.headers.get("Host") or "").rsplit(":", 1)[0].strip("[]").lower()
        if not self._host_ok(host):
            self._senden(421, "text/plain; charset=utf-8", "falsche Adresse".encode())
            return
        if getattr(self.server, "ist_codes", False) or getattr(self.server, "geraet_app", None):
            self._senden(404, "text/plain; charset=utf-8", "nicht gefunden".encode())
            return


        self._tag_post(lambda weg: weg.startswith("/w/api/") and self._loopback() and self._eigene_seite())

    def do_HEAD(self):
        self.do_GET()

    def do_GET(self):
        weg = urlparse(self.path).path
        tls = self.server.ist_tls


        host = (self.headers.get("Host") or "").rsplit(":", 1)[0].strip("[]").lower()
        if not self._host_ok(host):
            self._senden(421, "text/plain; charset=utf-8", "falsche Adresse".encode())
            return
        lokal = TEST and self.client_address[0] == "127.0.0.1"
        if (getattr(self.server, "geraet_app", None) and weg == "/gemeinsam/siegel.js") or (getattr(self.server, "ist_codes", False) and weg == "/siegel.js"):
            self._senden(200, "application/javascript; charset=utf-8", app_siegel_js())
            return
        if getattr(self.server, "geraet_app", None):
            ziel = geraete_app_datei(self.server.geraet_app, weg)
            if ziel:
                with open(os.path.join(ziel[0], ziel[1]), "rb") as f:
                    self._senden(200, DATEI_TYPEN[os.path.splitext(ziel[1])[1]], f.read())
                return
            self._senden(404, "text/plain; charset=utf-8", "nicht gefunden".encode())
            return
        if getattr(self.server, "ist_codes", False):
            ziel = CODES_DATEIEN.get(weg)
            if ziel:
                with open(os.path.join(ziel[0], ziel[1]), "rb") as f:
                    self._senden(200, DATEI_TYPEN[os.path.splitext(ziel[1])[1]], f.read())
                return
            self._senden(404, "text/plain; charset=utf-8", "nicht gefunden".encode())
            return

        if weg.startswith("/w/api/") and not self._eigene_seite():
            self._senden(403, "text/plain; charset=utf-8", "nur von der Werkstatt-Seite".encode())
            return
        if self._loopback():
            if app_datei_erlaubt(weg):
                self._app_datei(weg)
                return
            if weg in ("/werkstatt", "/werkstatt/"):
                weg = "/werkstatt/index.html"
            if weg.startswith("/werkstatt/") and self._werkstatt_datei(weg):
                return
            if weg.startswith("/w/api/") and not tag_server.sperre_erlaubt(weg, "GET"):
                self._json(tag_server.SPERRE_ANTWORT, 423)
                return
            if weg == "/w/api/update":
                import hashlib as _hl
                q = parse_qs(urlparse(self.path).query)
                b = (q.get("basis") or ["0"])[0]
                try:
                    build, roh, ueber = update_bauen((q.get("test_build") or [None])[0], int(b) if b.isdigit() else 0)
                except ValueError as e:
                    self._json({"fehler": str(e)}, 400)
                    return
                basis = int.from_bytes(roh[8:12], "big") if roh[:4] == b"BVU2" else 0
                self._json({"v": build, "b": basis, "bytes": len(roh), "sha": _hl.sha256(roh).hexdigest(),
                            "b64": tag_server.K.b64u(roh), "ws_pub": tag_server.ws_pub_b64u(), "art": "update",
                            "dateien": [{"name": n, "art": a, "bytes": g} for n, a, g in ueber]})
                return
            if weg == "/w/api/goldbriefe/pdf":
                import goldbrief_werkstatt
                pdf = goldbrief_werkstatt.abholen((parse_qs(urlparse(self.path).query).get("t") or [""])[0])
                if pdf is None:
                    self._senden(410, "text/plain; charset=utf-8", "Schon abgeholt oder abgelaufen - in der Werkstatt neu erstellen.".encode())
                else:
                    self._senden(200, "application/pdf", pdf, {"Cache-Control": "no-store", "Content-Disposition": 'inline; filename="OFFK3Y-Goldbriefe.pdf"'})
                return
            if weg == "/w/api/appupdate/liste":
                self._json(app_update_liste())
                return
            if weg == "/w/api/appupdate/erledigt":
                try:
                    self._json({"ok": True, "v": app_erledigt_setzen((parse_qs(urlparse(self.path).query).get("app") or [""])[0])})
                except (OSError, ValueError) as e:
                    self._json({"fehler": str(e)}, 400)
                return
            if weg == "/w/api/appupdate":
                import hashlib as _hl
                q = parse_qs(urlparse(self.path).query)
                b = (q.get("basis") or ["0"])[0]
                try:
                    v, roh, name = app_update_bauen((q.get("app") or [""])[0], int(b) if b.isdigit() else 0)
                except ValueError as e:
                    self._json({"fehler": str(e)}, 400)
                    return
                self._json({"app": (q.get("app") or [""])[0], "name": name, "v": v, "b": int(b) if b.isdigit() else 0, "bytes": len(roh),
                            "sha": _hl.sha256(roh).hexdigest(), "b64": tag_server.K.b64u(roh)})
                return
            if weg == "/w/api/update/basen":
                self._json(update_basen())
                return
            if weg == "/w/api/update/erledigt":
                self._json({"ok": True, "build": codec_erledigt_setzen()})
                return
            if weg.startswith("/w/api/"):
                erg = tag_server.get(weg, {k: v[0] for k, v in parse_qs(urlparse(self.path).query).items()})
                if erg is not None:
                    self._json(erg[1], erg[0])
                    return


        if tls or lokal:
            if app_datei_erlaubt(weg):
                self._app_datei(weg)
                return

        if not tls:


            hgp = os.path.join(ORDNER, "_claude_arbeitsordner", "iphone_hintergrund", "OFFK3Y_iPhone_Home-Bildschirm_Skizze_2026-12-05.png")
            if weg == "/hintergrund.png" and os.path.isfile(hgp):
                self._senden(200, "image/png", open(hgp, "rb").read())
                return
            if weg == "/offkey-codec.crt" and tresor.inhalt.get("zert"):
                roh = base64.b64decode(tresor.inhalt["zert"]["ca_der"])
                self._senden(200, "application/x-x509-ca-cert", roh,
                             {"Content-Disposition": 'attachment; filename="offkey-codec.crt"'})
                return
            if weg in ("/", "/einrichten"):
                seite = EINSTIEG % {"host": host, "port": PORT_HTTPS, "codes_port": PORT_CODES, "weitere_apps": weitere_apps_links(host),
                                    "ca_name": ca_anzeigename()}
                if TEST:
                    seite = seite.replace("<h1>OFFK3Y-Codec einrichten</h1>",
                                          '<h1 style="color:#ff5a4e">TEST &ndash; OFFK3Y-Codec einrichten</h1>'
                                          '<p style="color:#ff5a4e">&Uuml;bungsversion mit Test-Schl&uuml;sseln. '
                                          'Nach dem Test App vom Home-Bildschirm und Zertifikat wieder l&ouml;schen.</p>')
                self._senden(200, "text/html; charset=utf-8", seite.encode("utf-8"))
                return

        self._senden(404, "text/plain; charset=utf-8", "nicht gefunden".encode())
    def log_message(self, *_):
        pass


def ca_anzeigename():
    der = base64.b64decode(tresor.inhalt["zert"]["ca_der"])
    marke = CA_PRAEFIX.encode("utf-8")
    i = der.find(marke)
    return der[i:i + len(marke) + 16].decode("utf-8", "replace") if i >= 0 else CA_PRAEFIX.strip()


TEST_ERSETZUNGEN = {
    "index.html": [
        ("<title>OFFK3Y</title>", "<title>OFFK3Y TEST</title>"),
        ('content="OFFK3Y"', 'content="OFFK3Y TEST"'),
        ("<body>", '<body class="testmodus"><div class="testband">TESTVERSION &ndash; &Uuml;bungsschl&uuml;ssel, keine echten Nachrichten</div>'),
    ],
    "manifest.webmanifest": [
        ('"name": "OFFK3Y"', '"name": "OFFK3Y TEST"'),
        ('"short_name": "OFFK3Y"', '"short_name": "OFFK3Y TEST"'),
    ],
}


SERVER_PLATZHALTER = "const SERVER = { muster: false };"


ERSTE_BASIS_OHNE_MASTER = 427


DATEI_TYPEN = {".png": "image/png", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8",
               ".html": "text/html; charset=utf-8", ".webmanifest": "application/manifest+json",
               ".json": "application/json; charset=utf-8"}


def sw_dateien():
    try:
        with open(os.path.join(APP, "sw.js"), encoding="utf-8") as f:
            text = f.read()
        liste = text.split("const DATEIEN = [", 1)[1].split("];", 1)[0]
        return set(json.loads("[" + liste + "]"))
    except (OSError, IndexError, ValueError):
        return set()
def app_datei_erlaubt(weg):
    if weg in APP_DATEIEN:
        return APP_DATEIEN[weg]
    name = weg.lstrip("/")
    endung = os.path.splitext(name)[1].lower()
    if not name or ".." in name or "\\" in name or endung not in DATEI_TYPEN or name not in sw_dateien():
        return None
    voll = os.path.realpath(os.path.join(APP, name))
    if not voll.startswith(os.path.realpath(APP) + os.sep) or not os.path.isfile(voll):
        return None
    return (name, DATEI_TYPEN[endung])


def _update_dateien():
    import re as _re
    with open(os.path.join(APP, "index.html"), encoding="utf-8") as f:
        seite = f.read()
    namen = _re.findall(r'(?:src|href)="([a-z0-9_-]+\.(?:js|css))"', seite)
    return tuple(["index.html"] + [n for n in dict.fromkeys(namen) if n != "sw.js" and os.path.isfile(os.path.join(APP, n))])


SCHNAPP_ENDUNGEN = (".html", ".js", ".css", ".json", ".webmanifest")


def _build_von(app_js):
    import re as _re
    m = _re.search(rb'APP_VERSION = "[^"]*Build (\d+)', app_js)
    return int(m.group(1)) if m else 0


def schnappschuss(ueberschreiben=False):
    import shutil, time as _t
    with open(os.path.join(APP, "app.js"), "rb") as f:
        build = _build_von(f.read())
    if not build:
        return None
    ziel = os.path.join(UPDATES, "build_%d" % build)
    if os.path.isdir(ziel) and not ueberschreiben:
        return build
    neu = ziel + ".neu"
    shutil.rmtree(neu, ignore_errors=True)
    meta = {}
    for wurzel, _o, dateien in os.walk(APP):
        for d in dateien:
            if os.path.splitext(d)[1].lower() not in SCHNAPP_ENDUNGEN:
                continue
            q = os.path.join(wurzel, d)
            rel = os.path.relpath(q, APP).replace("\\", "/")
            z = os.path.join(neu, rel)
            os.makedirs(os.path.dirname(z), exist_ok=True)
            shutil.copy2(q, z)
            with open(q, "rb") as f:
                meta[rel] = hashlib.sha256(f.read()).hexdigest()
    with open(os.path.join(neu, "_schnappschuss.json"), "w", encoding="utf-8") as f:
        json.dump({"build": build, "zeit": int(_t.time()), "dateien": meta}, f, indent=1)
    shutil.rmtree(ziel, ignore_errors=True)
    os.replace(neu, ziel)
    return build


def schnappschuss_builds():
    try:
        return sorted(int(n[6:]) for n in os.listdir(UPDATES) if n.startswith("build_") and n[6:].isdigit()
                      and os.path.isdir(os.path.join(UPDATES, n)))
    except OSError:
        return []


def _verteilt():
    try:
        with open(os.path.join(UPDATES, "verteilt.json"), encoding="utf-8") as f:
            return int(json.load(f).get("build") or 0)
    except (OSError, ValueError, TypeError, AttributeError):
        return 0


CODEC_START_ERLEDIGT = 446


def codec_erledigt(aktuell=None):
    pfad = os.path.join(UPDATES, "erledigt.json")
    try:
        with open(pfad, encoding="utf-8") as f:
            d = json.load(f)
        if int(d.get("v") or 0) >= 2:
            return int(d.get("build") or 0)
    except (OSError, ValueError, TypeError, AttributeError):
        pass
    return codec_erledigt_setzen(CODEC_START_ERLEDIGT)
def codec_erledigt_setzen(build=None):
    if build is None:
        with open(os.path.join(APP, "app.js"), "rb") as f:
            build = _build_von(f.read())
    try:
        os.makedirs(UPDATES, exist_ok=True)
        with open(os.path.join(UPDATES, "erledigt.json"), "w", encoding="utf-8") as f:
            json.dump({"build": int(build), "v": 2}, f)
    except OSError:
        pass
    return int(build)


def update_basen():

    import update_delta as _ud
    with open(os.path.join(APP, "app.js"), "rb") as f:
        aktuell = _build_von(f.read())
    alle = schnappschuss_builds()
    erster = max(_ud.ERSTER_BVU2, ERSTE_BASIS_OHNE_MASTER)
    basen = [b for b in alle if erster <= b < aktuell]
    vt = _verteilt()
    vorschlag = vt if vt in basen else (basen[-1] if basen else 0)
    er = codec_erledigt(aktuell)
    return {"aktuell": aktuell, "basen": basen, "vorschlag": vorschlag, "verteilt": vt,
            "zu_alt": [b for b in alle if b < erster and b < aktuell], "erster_teil": erster,
            "erledigt": er, "offen": aktuell > er, "kurz": er if er in basen else 0}


def _basis_dateien(basis, namen):

    ordner = os.path.join(UPDATES, "build_%d" % basis)
    aus = {}
    for n in namen:
        p = os.path.join(ordner, n)
        if os.path.isfile(p):
            with open(p, "rb") as f:
                aus[n] = app_inhalt_aus(n, f.read())
    return aus


def update_bauen(test_build=None, basis=0):

    import zlib as _zlib, hashlib as _hl
    import tag_krypto as _K
    dateien = {}
    for n in _update_dateien():
        dateien[n] = app_inhalt(n)
    build = _build_von(dateien["app.js"])
    if not test_build:
        schnappschuss(ueberschreiben=True)
        try:
            os.makedirs(UPDATES, exist_ok=True)
            with open(os.path.join(UPDATES, "verteilt.json"), "w", encoding="utf-8") as f:
                json.dump({"build": build}, f)
        except OSError:
            pass
    if test_build and TEST:
        neu = int(test_build)
        dateien["app.js"] = dateien["app.js"].replace(b'Build %d"' % build, b'Build %d"' % neu)
        build = neu
    signieren = lambda k: _K.ecdsa_signieren(int(tag_server.W()["ws_d"], 16), k)
    basis = int(basis or 0)
    if basis:
        import update_delta as _ud
        if basis < _ud.ERSTER_BVU2:
            raise ValueError("Build %d kann noch keine Teil-Updates - bitte Voll-Update" % basis)
        if basis < ERSTE_BASIS_OHNE_MASTER:
            raise ValueError("Build %d ist zu alt fuer ein Teil-Update - bitte Voll-Update" % basis)
        if basis >= build:
            raise ValueError("Basis Build %d ist nicht aelter als Build %d" % (basis, build))
        if basis not in schnappschuss_builds():
            raise ValueError("Kein Schnappschuss von Build %d" % basis)
        paket, ueber = _ud.bvu2_bauen(build, basis, dateien, _basis_dateien(basis, list(dateien)), signieren)
        return build, paket, ueber
    kopf, daten = bytearray(b"BVU1" + build.to_bytes(4, "big") + bytes([len(dateien)])), bytearray()
    for n, roh in dateien.items():
        z = _zlib.compressobj(9, _zlib.DEFLATED, -15)
        gepackt = z.compress(roh) + z.flush()
        nb = n.encode()
        kopf += bytes([len(nb)]) + nb + len(roh).to_bytes(4, "big") + len(gepackt).to_bytes(4, "big") + _hl.sha256(roh).digest()
        daten += gepackt
    koerper = bytes(kopf + daten)
    return build, koerper + signieren(koerper), [(n, "ganz", 0) for n in dateien]


APPS_UPDATES = os.path.join(UPDATES, "apps")
APP_TEXT = (".html", ".js", ".css")


def app_siegel_js():
    try:
        ws = tag_server.ws_pub_b64u() or ""
    except Exception:
        ws = ""
    return ('window.OFFK3Y_SIEGEL = "%s";\n' % ws).encode("utf-8")


def app_namen():
    namen = [n for n in GERAETE_APPS if os.path.isfile(os.path.join(GERAETE_APPS_ORDNER, n, "index.html"))]
    return (["codes"] if os.path.isfile(os.path.join(CODES, "index.html")) else []) + namen


def app_text_dateien(app):
    aus = {}
    if app == "codes":
        for weg, (ordner, datei) in CODES_DATEIEN.items():
            if weg in ("/", "/sw.js") or weg.startswith("/lib/") or os.path.splitext(datei)[1] not in APP_TEXT:
                continue
            with open(os.path.join(ordner, datei), "rb") as f:
                aus[weg[1:]] = f.read()
        return aus
    if app not in GERAETE_APPS:
        raise ValueError("Unbekannte App: %s" % app)
    eigen = os.path.join(GERAETE_APPS_ORDNER, app)
    for n in sorted(os.listdir(eigen)):
        if os.path.splitext(n)[1] in APP_TEXT and n != "sw.js" and os.path.isfile(os.path.join(eigen, n)):
            with open(os.path.join(eigen, n), "rb") as f:
                aus[n] = f.read()
    gem = os.path.join(GERAETE_APPS_ORDNER, "gemeinsam")
    for n in sorted(os.listdir(gem)):
        if os.path.splitext(n)[1] in APP_TEXT and os.path.isfile(os.path.join(gem, n)):
            with open(os.path.join(gem, n), "rb") as f:
                aus["gemeinsam/" + n] = f.read()
    for weg, ziel in list(GEMEINSAM_AUS_APP.items()) + list(APP_EIGEN_AUS_APP.get(app, {}).items()):
        ordner, datei = _eigen_ort(ziel)
        if weg.startswith("/gemeinsam/") and os.path.splitext(datei)[1] in APP_TEXT:
            with open(os.path.join(ordner, datei), "rb") as f:
                aus[weg[1:]] = f.read()
    return aus


def app_build(app):
    import re as _re
    sw = os.path.join(CODES if app == "codes" else os.path.join(GERAETE_APPS_ORDNER, app), "sw.js")
    with open(sw, "rb") as f:
        m = _re.search(rb'const CACHE = "offk3y-[a-z0-9]+-v(\d+)"', f.read())
    if not m:
        raise ValueError("Build der App %s nicht gefunden" % app)
    return int(m.group(1))


def app_anzeigename(app):
    try:
        with open(os.path.join(CODES if app == "codes" else os.path.join(GERAETE_APPS_ORDNER, app), "manifest.webmanifest"), encoding="utf-8") as f:
            return json.load(f).get("name") or app
    except (OSError, ValueError):
        return app


def app_schnappschuss(app):

    build = app_build(app)
    ziel = os.path.join(APPS_UPDATES, app, str(build))
    if os.path.isdir(ziel):
        return None
    tmp = ziel + ".neu"
    shutil.rmtree(tmp, ignore_errors=True)
    for weg, roh in app_text_dateien(app).items():
        pfad = os.path.join(tmp, *weg.split("/"))
        os.makedirs(os.path.dirname(pfad), exist_ok=True)
        with open(pfad, "wb") as f:
            f.write(roh)
    os.replace(tmp, ziel)
    return build


def app_schnappschuss_dateien(app, build):
    wurzel = os.path.join(APPS_UPDATES, app, str(int(build)))
    aus = {}
    for ordner, _d, dateien in os.walk(wurzel):
        for n in dateien:
            pfad = os.path.join(ordner, n)
            with open(pfad, "rb") as f:
                aus[os.path.relpath(pfad, wurzel).replace(os.sep, "/")] = f.read()
    return aus


def app_verteilt():
    try:
        with open(os.path.join(APPS_UPDATES, "verteilt.json"), encoding="utf-8") as f:
            return json.load(f)
    except (OSError, ValueError):
        return {}


START_ERLEDIGT = {"center": 17, "rechner": 25}


def app_erledigt():
    pfad = os.path.join(APPS_UPDATES, "erledigt.json")
    try:
        with open(pfad, encoding="utf-8") as f:
            return json.load(f)
    except (OSError, ValueError):
        pass
    e = {}
    for app in app_namen():
        try:
            e[app] = int(START_ERLEDIGT.get(app) or app_build(app))
        except (OSError, ValueError):
            continue
    app_erledigt_schreiben(e)
    return e
def app_erledigt_schreiben(e):
    try:
        os.makedirs(APPS_UPDATES, exist_ok=True)
        with open(os.path.join(APPS_UPDATES, "erledigt.json"), "w", encoding="utf-8") as f:
            json.dump(e, f)
    except OSError:
        pass


def app_update_liste():
    liste = []
    erledigt = app_erledigt()
    for app in app_namen():
        try:
            v = app_build(app)
            app_schnappschuss(app)
            alt = int(erledigt.get(app) or 0)
            if alt >= v:
                continue
            basis = alt if alt and os.path.isdir(os.path.join(APPS_UPDATES, app, str(alt))) else 0
            liste.append({"app": app, "name": app_anzeigename(app), "v": v, "von": alt, "basis": basis})
        except (OSError, ValueError) as e:
            liste.append({"app": app, "name": app_anzeigename(app), "fehler": str(e)})
    return {"apps": liste}


def app_erledigt_setzen(app):

    if app not in app_namen():
        raise ValueError("Unbekannte App: %s" % app)
    e = app_erledigt()
    e[app] = app_build(app)
    app_erledigt_schreiben(e)
    return e[app]


def app_update_bauen(app, basis=0):

    import zlib as _zlib, hashlib as _hl
    import tag_krypto as _K
    if app not in app_namen():
        raise ValueError("Unbekannte App: %s" % app)
    v = app_build(app)
    app_schnappschuss(app)
    dateien = app_text_dateien(app)
    alt = {}
    if basis:
        if basis >= v:
            raise ValueError("Basis Build %d ist nicht aelter als Build %d" % (basis, v))
        if not os.path.isdir(os.path.join(APPS_UPDATES, app, str(basis))):
            raise ValueError("Kein Schnappschuss von Build %d - bitte Voll-Update" % basis)
        alt = app_schnappschuss_dateien(app, basis)
    eintraege, daten = [], bytearray()
    for weg in sorted(dateien):
        roh = dateien[weg]
        g = 0
        if not basis or alt.get(weg) != roh:
            z = _zlib.compressobj(9, _zlib.DEFLATED, -15)
            gepackt = z.compress(roh) + z.flush()
            daten += gepackt
            g = len(gepackt)
        eintraege.append({"p": weg, "s": len(roh), "h": _hl.sha256(roh).hexdigest(), "g": g})
    kopf = json.dumps({"app": app, "v": v, "b": int(basis or 0), "d": eintraege}, separators=(",", ":")).encode("utf-8")
    koerper = b"BVA1" + len(kopf).to_bytes(4, "big") + kopf + bytes(daten)
    paket = koerper + _K.ecdsa_signieren(int(tag_server.W()["ws_d"], 16), koerper)
    try:
        verteilt = app_verteilt()
        verteilt[app] = v
        os.makedirs(APPS_UPDATES, exist_ok=True)
        with open(os.path.join(APPS_UPDATES, "verteilt.json"), "w", encoding="utf-8") as f:
            json.dump(verteilt, f)
    except OSError:
        pass
    return v, paket, app_anzeigename(app)


def app_inhalt(name):
    with open(os.path.join(APP, name), "rb") as f:
        return app_inhalt_aus(name, f.read())


def app_inhalt_aus(name, roh):

    if name == "app.js":

        text = roh.decode("utf-8")
        if SERVER_PLATZHALTER in text:
            platzhalter, einst = SERVER_PLATZHALTER, {"muster": MUSTER}
        else:
            raise RuntimeError("Platzhalter fuer die Server-Einstellungen fehlt in app.js")
        if TAGMODUS:
            einst["siegel"] = tag_server.ws_pub_b64u()
        if VERSION_ECHT:
            einst["version"] = VERSION_ECHT
        roh = text.replace(platzhalter, "const SERVER = %s;" % json.dumps(einst)).encode("utf-8")
    if TEST and name in TEST_ERSETZUNGEN:
        text = roh.decode("utf-8")
        for alt, neu in TEST_ERSETZUNGEN[name]:
            if alt not in text:
                raise RuntimeError("Testmarkierung passt nicht mehr zu %s: %s" % (name, alt))
            text = text.replace(alt, neu)
        roh = text.encode("utf-8")
    return roh


class Server(ThreadingHTTPServer):
    daemon_threads = True

    plaetze_wlan = threading.BoundedSemaphore(48)
    plaetze_lokal = threading.BoundedSemaphore(32)

    def _topf(self, client_address):
        return Server.plaetze_lokal if client_address and client_address[0] in ("127.0.0.1", "::1") else Server.plaetze_wlan
    def process_request(self, request, client_address):
        topf = self._topf(client_address)
        if not topf.acquire(blocking=False):
            self.shutdown_request(request)
            return
        try:
            super().process_request(request, client_address)
        except Exception:
            topf.release()
            raise

    def process_request_thread(self, request, client_address):
        try:
            super().process_request_thread(request, client_address)
        finally:
            self._topf(client_address).release()

    def __init__(self, adresse, kontext=None, codes=False, geraet_app=None):
        super().__init__(adresse, Anfrage)
        self.kontext = kontext
        self.ist_tls = kontext is not None
        self.ist_codes = codes
        self.geraet_app = geraet_app

    def handle_error(self, request, client_address):


        art = sys.exc_info()[0]
        if art is not None and issubclass(art, (ConnectionError, TimeoutError, ssl.SSLError)):
            return
        super().handle_error(request, client_address)

    def finish_request(self, request, client_address):
        request.settimeout(20)
        if not self.ist_tls:
            super().finish_request(request, client_address)
            return
        try:
            verbindung = self.kontext.wrap_socket(request, server_side=True)
        except (ssl.SSLError, OSError):
            return
        try:
            super().finish_request(verbindung, client_address)
        finally:
            try:
                verbindung.close()
            except OSError:
                pass


def starte(port, tls, kontext=None, codes=False, geraet_app=None):
    srv = Server(("0.0.0.0", port), kontext if tls else None, codes, geraet_app)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv


PASSWORT_STERNCHEN = False


def passwort_eingabe(frage):

    if not PASSWORT_STERNCHEN:
        return getpass.getpass(frage)
    try:
        import msvcrt
    except ImportError:
        return getpass.getpass(frage + "(unsichtbare Eingabe) ")
    if not sys.stdin.isatty():
        return getpass.getpass(frage)
    sys.stdout.write(frage)
    sys.stdout.flush()
    zeichen = []
    while True:
        z = msvcrt.getwch()
        if z in ("\r", "\n"):
            sys.stdout.write("\n")
            return "".join(zeichen)
        if z == "\x03":
            raise KeyboardInterrupt
        if z == "\x08":
            if zeichen:
                zeichen.pop()
                sys.stdout.write("\b \b")
        elif z in ("\x00", "\xe0"):
            msvcrt.getwch()
            continue
        elif z >= " ":
            zeichen.append(z)
            sys.stdout.write("*")
        sys.stdout.flush()


def notfall_wiederherstellen():
    while True:
        kopien = [k for k in notfall_kopie.kopien_suchen() if k["stand"]]
        print("")
        if not kopien:
            print("  Keine Notfall-Kopie gefunden. Den Stick mit der Notfall-Kopie einstecken.")
        for i, k in enumerate(kopien):
            print("    %d = Kopie vom %s  auf %s %s" % (i + 1, datetime.fromtimestamp(k["stand"] / 1000).strftime("%d.%m.%Y %H:%M"),
                                                       k["laufwerk"], ("(%s)" % k["stick"]) if k["stick"] else ""))
        wahl = input("  Nummer eingeben, S = nochmal suchen, Z = zurueck: ").strip().upper()
        if wahl == "Z":
            return False
        if not wahl.isdigit() or not 1 <= int(wahl) <= len(kopien):
            continue
        pw = passwort_eingabe("  Admin-Passwort dieser Kopie: ")
        print("  Pruefe ...", flush=True)
        try:
            k = notfall_kopie.kopie_oeffnen(kopien[int(wahl) - 1]["pfad"], pw)
            tag_server.notfall_einsetzen(tresor, k)
        except notfall_kopie.KopieFehler as e:
            print("  %s" % e)
            continue
        tresor.fertig = False
        print("")
        print("  WIEDERHERGESTELLT: Stand vom %s, %d Schluesseldateien." % (datetime.fromtimestamp(k["stand"] / 1000).strftime("%d.%m.%Y %H:%M"), len(k["dateien"])))
        print("  Jetzt den Stick abziehen und wieder sicher wegschliessen.")
        print("  Danach normal weiter: Tagespaket zum Server, dann den Rueckfilm lesen - er bringt zurueck, was seit der Kopie dazukam.")
        return True

def admin_passwort_erfragen():
    test_pw = os.environ.get("QRK_ADMIN_PW") if TEST else None
    if os.path.exists(TRESOR):
        for versuch in range(5):
            pw = test_pw or passwort_eingabe("  Admin-Passwort: ")
            print("  Pruefe ...", flush=True)
            try:
                offen = tresor.oeffnen(pw)
            except (ValueError, KeyError, TypeError):
                print("  Die Tresor-Datei auf diesem Laptop ist BESCHAEDIGT. Weiter geht es mit der Notfall-Kopie vom Stick.")
                if not test_pw and notfall_wiederherstellen():
                    return
                raise SystemExit(1)
            if offen:
                return
            print("  Falsch.", flush=True)
            if test_pw:
                break
        print("  Zu viele Fehlversuche.")
        raise SystemExit(1)

    while not test_pw:
        print("  Auf diesem Laptop gibt es noch KEINEN Tresor.")
        print("    N = NEU anfangen (neue Schluessel - alle Handys muessen neu eingerichtet werden)")
        print("    W = WIEDERHERSTELLEN vom Stick mit der Notfall-Kopie")
        wahl = input("  N oder W: ").strip().upper()
        if wahl == "W" and notfall_wiederherstellen():
            return
        if wahl == "N":
            break
        print("")
    print("  ERSTER START — es wird ein neuer Schluesselvorrat angelegt.")
    print("  Lege ein Admin-Passwort fest (mind. %d Zeichen)." % ADMIN_PW_MIN)
    print("  Ohne dieses Passwort ist der Vorrat verloren - gut merken!")
    print("  Beim Tippen erscheinen nur Sternchen *, danach Enter druecken.")
    print("")
    while True:
        pw = test_pw or passwort_eingabe("  Neues Admin-Passwort: ")
        if len(pw) < ADMIN_PW_MIN:
            print("  Zu kurz (%d Zeichen, mindestens %d)." % (len(pw), ADMIN_PW_MIN))
            continue
        if not test_pw and passwort_eingabe("  Nochmal zur Kontrolle: ") != pw:
            print("  Stimmt nicht ueberein.")
            continue
        break
    tresor.anlegen(pw)


def werkstatt_pin_festlegen():

    if tag_server.pin_gesetzt():
        return
    test_pin = os.environ.get("QRK_WERKSTATT_PIN") if TEST else None
    print("")
    print("  WERKSTATT-PIN festlegen (mind. %d Zeichen, NICHT das Admin-Passwort) - EINMALIG." % tag_server.PIN_MIN)
    print("  Sie wird nur gebraucht, wenn du das Film-Vollbild verlaesst (dann ist die Werkstatt gesperrt). Nur im Kopf merken.")
    while True:
        pin = test_pin or passwort_eingabe("  Neue Werkstatt-PIN: ")
        if len(pin) < tag_server.PIN_MIN:
            print("  Zu kurz (mindestens %d Zeichen)." % tag_server.PIN_MIN)
            if test_pin:
                raise SystemExit(1)
            continue
        if not test_pin and passwort_eingabe("  Nochmal zur Kontrolle: ") != pin:
            print("  Stimmt nicht ueberein.")
            continue
        break
    tag_server.pin_setzen(pin)
    print("  Werkstatt-PIN gespeichert.", flush=True)


def zertifikat_bereitstellen():
    ips = lan_adressen()
    if not ips:
        return []
    z = tresor.inhalt.get("zert")
    alt_tage = (jetzt_ms() - z["erstellt_ms"]) / 86400000 if z else None

    if not z or not set(ips) <= set(z["ips"]) or alt_tage > ZERT_TAGE - 30:
        print("  Neues Netzwerk erkannt - erzeuge Zertifikat (dauert ein paar Sekunden) ...",
              flush=True)
        tresor.inhalt["zert"] = zertifikate_erzeugen(ips)
        tresor.speichern()
    return ips


def notfall_beenden():

    def ende():
        threading.Event().wait(2)
        print("")
        print("  WIEDERHERGESTELLT. Dieses Fenster schliessen und die Werkstatt neu starten (1 - GROSS STARTEN).", flush=True)
        os._exit(0)
    threading.Thread(target=ende, daemon=True).start()


def aufraeumen_regelmaessig():
    while True:
        threading.Event().wait(600)
        with sperre:
            tresor.aufraeumen()

if __name__ == "__main__":
    print("")
    print("  ============================================")
    print("   OFFKEY-CODEC  -  Installations-Server" + ("   ***  TESTMODUS  ***" if TEST else ""))
    print("  ============================================")
    print("")
    if TEST:
        print("  Uebungsvorrat (%d Tage Stundenschluessel) in: %s" % (STUNDEN // 24, DATEN))
        print("  Keine echten Schluessel - gefahrlos auf geliehenen Handys.")
        print("")
    admin_passwort_erfragen()
    with sperre:
        umgestellt = tresor.kette_bereitstellen()
        tresor.aufraeumen()
    if umgestellt:
        print("")
        print("  UMSTELLUNG Build 214: Wochenschluessel geloescht, neue Stunden-Kette angelegt.", flush=True)
        print("  ALLE Handys muessen jetzt neu eingerichtet werden (alte Codes sind nicht mehr lesbar).", flush=True)
    if notfall_kopie.RUNDEN != RUNDEN:
        raise SystemExit("  notfall_kopie.RUNDEN passt nicht zu server.RUNDEN - Claude Bescheid sagen.")
    tag_server.beenden_fn = notfall_beenden
    if tag_server.init(tresor, sperre, TEST):
        print("")
        print("  WERKSTATT: Tagescode-Schluessel neu angelegt (liegen im Tresor). Das Siegel steht unten.", flush=True)
    werkstatt_pin_festlegen()
    try:
        sb = schnappschuss()
        if sb:
            print("  Update-Schnappschuss Build %d: %s" % (sb, os.path.join(UPDATES, "build_%d" % sb)), flush=True)
    except OSError as e:
        print("  Update-Schnappschuss nicht moeglich: %s" % e, flush=True)
    for _app in app_namen():
        try:
            _b = app_schnappschuss(_app)
            if _b:
                print("  App-Schnappschuss %s Build %d" % (_app, _b), flush=True)
        except (OSError, ValueError) as e:
            print("  App-Schnappschuss %s nicht moeglich: %s" % (_app, e), flush=True)
    ips = zertifikat_bereitstellen()
    ERLAUBTE_HOSTS.update(ips)
    if TEST:
        ERLAUBTE_HOSTS.update(("localhost", "127.0.0.1"))
    try:
        starte(PORT_HTTP, False)
        if ips:
            starte(PORT_HTTPS, True, ssl_kontext(tresor.inhalt["zert"]))
            starte(PORT_CODES, True, ssl_kontext(tresor.inhalt["zert"]), codes=True)
            for _name, _port in GERAETE_APPS.items():
                if os.path.isfile(os.path.join(GERAETE_APPS_ORDNER, _name, "index.html")):
                    starte(_port, True, ssl_kontext(tresor.inhalt["zert"]), geraet_app=_name)
    except OSError as e:
        print("")
        print("  START FEHLGESCHLAGEN: Port %d/%d/%d belegt? Laeuft der Server schon?" % (PORT_HTTP, PORT_HTTPS, PORT_CODES))
        print("  (%s)" % e)
        raise SystemExit(1)
    threading.Thread(target=aufraeumen_regelmaessig, daemon=True).start()


    print("")
    print("  Tresor offen.  Nachrichten sind %d Stunden lesbar." % LEBEN_STUNDEN)
    print("  Schluesselkette gueltig bis %s%s" % (tresor.ende_text(), "  (ABGELAUFEN!)" if tresor.abgelaufen() else ""))
    print("")
    print("  Neue Handys bekommen: %s" % ("TAGESCODE (Lichtschranke) - Werkstatt-Schluessel, keine Kette" if TAGMODUS else "Stundenkette (QRK_KETTE=1)"))
    print("  Werkstatt (nur auf diesem Rechner):  http://localhost:%d/werkstatt/" % PORT_HTTP)
    print("  Werkstatt-Siegel fuer den Kurier-Server (Render: WERKSTATT_SIEGEL):")
    print("       %s" % tag_server.ws_pub_b64u())
    if ips:
        fa = hashlib.sha256(base64.b64decode(tresor.inhalt["zert"]["ca_der"])).hexdigest().upper()
        print("  Zertifikat-Fingerabdruck SHA-256 (PFLICHT am iPhone: Einstellungen > Profil > Mehr Details vergleichen, steht auch gross in der Werkstatt):")
        print("       %s" % " ".join(fa[i:i + 2] for i in range(0, 64, 2)))
        print("")
        print("  Auf dem iPhone in SAFARI eingeben:")
        for ip in ips:
            print("       http://%s:%d" % (ip, PORT_HTTP))
    else:
        print("")
        print("  OHNE WLAN gestartet: Werkstatt und Film laufen (Adresse oben).")
        print("  Handys einrichten geht nur mit WLAN - dafuer WLAN an und die Werkstatt neu starten.")
    print("")
    print("  Fragt Windows nach der Firewall: 'Private Netzwerke' ERLAUBEN.")
    print("  DIESES FENSTER IST DIE WERKSTATT - immer offen lassen (nur minimieren). Beenden: Strg + C")
    print("")
    sys.stdout.flush()
    try:
        threading.Event().wait()
    except KeyboardInterrupt:
        print("  beendet.")
