
import base64
import gzip
import hashlib
import hmac
import io
import collections
import json
import os
import traceback
import re
import secrets
import subprocess
import tarfile
import tempfile
import socket
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlparse, unquote, parse_qs
import urllib.request
from kommentare import ohne_kommentare
import tagescode


PORT = int(os.environ.get("PORT", 8090))

ORDNER = os.path.dirname(os.path.abspath(__file__))
WEB_ORDNER = os.path.join(ORDNER, "web")


ADRESSE_LAENGE = 32
GEHEIM_LAENGE = 64
CODE_MAX = 40000
FACH_MAX = 200
ABHOLEN_MAX = 20
AUFHEBEN_TAGE = 8
KURZ_STUNDEN = 48
AUFRAEUM_ABSTAND = 60
ANFRAGE_MAX = 6500000
PAKET_ANFRAGE_MAX = 12000000


GROSS_MAX = 6000000
GROSS_FACH = 10
ABHOLEN_ZEICHEN = 6500000


GROSS_LESEN = 1000000
def _umg_zahl(name, vorgabe):
    try:
        return int(str(os.environ.get(name, "") or vorgabe).strip())
    except ValueError:
        print("  WARNUNG: %s ist keine Zahl - nehme %d" % (name, vorgabe), flush=True)
        return vorgabe
GROSS_GLEICHZEITIG = max(2, _umg_zahl("GROSS_GLEICHZEITIG", 8))
GROSS_WARTEN = 30
_gross_faeden = threading.BoundedSemaphore(GROSS_GLEICHZEITIG)
IP_PAKETE_MIN = 60
IP_ZEICHEN_10MIN = 1500000000
FACH_PAKETE_MIN = 30
FACH_ZEICHEN_MAX = 200000000
GESAMT_ZEICHEN_MAX = 25000000000
GESAMT_ZEICHEN_MAX = max(10000000, _umg_zahl("GESAMT_ZEICHEN_MAX", GESAMT_ZEICHEN_MAX))
UNBEKANNT_ZEICHEN_MAX = 20000000
BEKANNT_TAGE = 60
PUSH_ABSTAND = 3


MIN_ANRECHNUNG = min(40000, max(1, _umg_zahl("MIN_EINTRAG_ZEICHEN", 2000)))
ZEILEN_MAX = max(1000, _umg_zahl("ZEILEN_MAX", 200000))
ANTEIL_BODEN = 5000000
ANTEIL_ZEILEN_BODEN = 2000

def anrechnung(n):
    return max(int(n or 0), MIN_ANRECHNUNG)
IST_HEX = re.compile(r"^[0-9a-f]+$")
sperre = threading.Lock()

DB_URL = os.environ.get("DATABASE_URL", "").strip()
if DB_URL.startswith("postgres://"):
    DB_URL = "postgresql://" + DB_URL[len("postgres://"):]
NUTZT_DB = DB_URL.startswith("postgresql://")


PF_STAPEL_MAX = 256
PF_SCHONFRIST = 600
PF_MERK_MAX = 300000
PF_START = time.time()

def heute():
    return int(time.time() // 86400)

def jetzt_ms():

    return int(time.time() * 1000)


VERBINDUNG_VORRAT = 4
VERBINDUNG_RUHE = 60
_vorrat = []
_vorrat_sperre = threading.Lock()


WAECHTER_MIN = 600
WAECHTER_TEUER = 20
WAECHTER_RUECK = _umg_zahl("WAECHTER_RUECK", 90)


WAECHTER_SHOP = 120
WAECHTER_TEUER_WEGE = ("/api/tag/paket", "/api/tag/update", "/api/tag/rueck", "/api/tag/problem", "/api/tag/nachtrag", "/api/push-an", "/api/klingel/an", "/api/tag/admin/anmelden",
                       "/api/tag/tresor/anlegen", "/api/tag/anteil/anlegen", "/api/tag/anteil/alarm", "/api/tag/tresor/notfall", "/api/tag/ksiegel/anfrage", "/api/tag/asiegel/anfrage", "/api/brief/binden", "/api/tag/alarm", "/api/tag/kurier_verloren",
                       "/api/tag/codehaus_alarm",
                       "/api/tag/shop/sperren", "/api/tag/shop/nachricht", "/api/tag/shop/rufen")
WAECHTER_GRENZE_WEG = {"/api/tag/rueck": WAECHTER_RUECK, "/api/tag/paket": WAECHTER_RUECK, "/api/tag/shop/rufen": WAECHTER_SHOP}

ONION_LAUT = 120
MEDIEN_JUNG_TAG = 2000000000

_HERKUNFT_FEST = ("https://offk3y.de", "https://www.offk3y.de")

CODE_HAUS_HERKUNFT = ("https://offk3y.github.io",)
_HERKUNFT_NETZ = re.compile(r"^https?://(localhost|127\.\d+\.\d+\.\d+|\[::1\])(:\d+)?$")
_HERKUNFT_EXTRA = tuple(x.strip().rstrip("/") for x in os.environ.get("KURIER_CORS_EXTRA", "").split(",") if x.strip().startswith(("http://", "https://")))
def pc_browser(kopf):
    if (kopf.get("Origin") or "").strip() not in CODE_HAUS_HERKUNFT:
        return False
    ua = kopf.get("User-Agent") or ""
    if "Chromium" in (kopf.get("Sec-CH-UA") or "") or re.search(r"Windows|Linux|Chrome|Android", kopf.get("Sec-CH-UA-Platform") or ""):
        return True
    if re.search(r"iPhone|iPad|iPod", ua):
        return False
    return not ("Macintosh" in ua and not re.search(r"Chrome/|Chromium/|Firefox/|Edg/", ua))

def herkunft_erlaubt(h):
    if h in _HERKUNFT_FEST or h in CODE_HAUS_HERKUNFT or h in _HERKUNFT_EXTRA or (not NUTZT_DB and _HERKUNFT_NETZ.match(h)):
        return True
    o = onion_stand.get("adresse") if isinstance(globals().get("onion_stand"), dict) else None
    return bool(o) and h in ("http://" + o, "https://" + o)

WAECHTER_HOMEPAGE = ("/api/tag/bestellung", "/api/tag/support", "/api/tag/widerruf")
WAECHTER_HP_10MIN, WAECHTER_HP_TAG = 3, 10


WAECHTER_HP_ONION_10MIN, WAECHTER_HP_ONION_TAG = 15, 100
waechter, waechter_sperre = {}, threading.Lock()


class _Leihe:

    def __enter__(self):
        import psycopg
        self.c = None
        with _vorrat_sperre:
            while _vorrat and self.c is None:
                c, t = _vorrat.pop()
                if time.time() - t < VERBINDUNG_RUHE and not c.closed and not c.broken:
                    self.c = c
                else:
                    _zu(c)
        if self.c is None:
            self.c = psycopg.connect(DB_URL, connect_timeout=10)
        return self.c

    def __exit__(self, typ, wert, tb):
        c = self.c
        try:
            if typ is None:
                c.commit()
            else:
                c.rollback()
        except Exception:
            _zu(c)
            return False
        if c.closed or c.broken:
            return False
        with _vorrat_sperre:
            if len(_vorrat) < VERBINDUNG_VORRAT:
                _vorrat.append((c, time.time()))
                return False
        _zu(c)
        return False


def _zu(c):
    try:
        c.close()
    except Exception:
        pass


def db_verbindung():
    return _Leihe()


def vorrat_putzen():

    with _vorrat_sperre:
        bleiben = [(c, t) for c, t in _vorrat if time.time() - t < VERBINDUNG_RUHE]
        weg = [c for c, t in _vorrat if time.time() - t >= VERBINDUNG_RUHE]
        _vorrat[:] = bleiben
    for c in weg:
        _zu(c)


def db_vorbereiten():
    with db_verbindung() as c:
        c.execute(
            "CREATE TABLE IF NOT EXISTS post ("
            " id serial PRIMARY KEY,"
            " adresse text NOT NULL,"
            " code text NOT NULL,"
            " t bigint NOT NULL)"
        )
        c.execute("CREATE INDEX IF NOT EXISTS post_adresse ON post (adresse)")
        c.execute("ALTER TABLE post ADD COLUMN IF NOT EXISTS kurz boolean NOT NULL DEFAULT false")

        c.execute("CREATE TABLE IF NOT EXISTS faecher (adresse text PRIMARY KEY, tag integer NOT NULL)")


        c.execute("ALTER TABLE faecher ADD COLUMN IF NOT EXISTS seit integer")
        c.execute("CREATE TABLE IF NOT EXISTS medien (id text PRIMARY KEY, daten text NOT NULL, bis bigint NOT NULL, rest integer NOT NULL)")

        c.execute("ALTER TABLE medien ADD COLUMN IF NOT EXISTS marken text")
        c.commit()


def db_bekannte_laden():
    with db_verbindung() as c:
        zeilen = c.execute("SELECT adresse FROM faecher WHERE tag >= %s", (heute() - BEKANNT_TAGE,)).fetchall()
        try:
            for a, seit in c.execute("SELECT adresse, seit FROM faecher WHERE seit IS NOT NULL AND seit >= %s",
                                     (heute() - JUNG_S // 86400,)).fetchall():
                _jung[a] = (int(seit) + 1) * 86400 - 1
        except Exception:
            pass
        try:
            zeilen += c.execute("SELECT DISTINCT adresse FROM push").fetchall()
        except Exception:
            pass
    return {z[0] for z in zeilen}

_faecher_aufgeraeumt = [0]


_faecher_merk = {"d": None}
_faecher_sperre = threading.Lock()


def db_bekannt_merken(adresse):
    with db_verbindung() as c:
        c.execute("INSERT INTO faecher (adresse, tag, seit) VALUES (%s, %s, %s) ON CONFLICT (adresse) DO UPDATE SET tag = EXCLUDED.tag",
                  (adresse, heute(), heute()))
        weg_vor = None
        if _faecher_aufgeraeumt[0] != heute():
            _faecher_aufgeraeumt[0] = heute()
            weg_vor = heute() - BEKANNT_TAGE
            c.execute("DELETE FROM faecher WHERE tag < %s", (weg_vor,))
        c.commit()
    with _faecher_sperre:
        d = _faecher_merk["d"]
        if d is not None:
            d[adresse] = heute()
            if weg_vor is not None:
                for a in [a for a, t in d.items() if t < weg_vor]:
                    d.pop(a, None)

def faecher_entfernen(adressen):
    adressen = [str(a) for a in (adressen or []) if a]
    if not adressen:
        return 0
    if NUTZT_DB:
        with db_verbindung() as c:
            for a in adressen:
                c.execute("DELETE FROM faecher WHERE adresse = %s", (a,))
            c.commit()
        with _faecher_sperre:
            d = _faecher_merk["d"]
            if d is not None:
                for a in adressen:
                    d.pop(a, None)
    for a in adressen:
        ram_bekannt.pop(a, None)
        ram_seit.pop(a, None)
    return len(adressen)


def neuanfang_kurier_tabellen(behalten, grenze_tag):

    zahl = {}
    if NUTZT_DB:
        with db_verbindung() as c:
            weg = [z[0] for z in c.execute("SELECT adresse FROM faecher WHERE tag < %s", (grenze_tag,)).fetchall() if z[0] not in behalten]
            if weg:
                zahl["post"] = c.execute("DELETE FROM post WHERE adresse = ANY(%s)", (weg,)).rowcount
                zahl["faecher"] = c.execute("DELETE FROM faecher WHERE adresse = ANY(%s)", (weg,)).rowcount
                if c.execute("SELECT to_regclass('push')").fetchone()[0]:
                    zahl["push"] = c.execute("DELETE FROM push WHERE adresse = ANY(%s)", (weg,)).rowcount
            c.commit()
    else:
        weg = [a for a, t in ram_bekannt.items() if int(t) < grenze_tag and a not in behalten]
        zahl["faecher"] = len(weg)
        zahl["post"] = sum(len(speicher.pop(a, [])) for a in weg)
    weg = set(weg)
    with sperre:
        for a in weg:
            bekannt.discard(a); bekannt_heute.discard(a); ram_bekannt.pop(a, None); ram_seit.pop(a, None); _jung.pop(a, None)
    with _faecher_sperre:
        d = _faecher_merk["d"]
        if d is not None:
            for a in weg:
                d.pop(a, None)
    with verzeichnis_sperre:
        for a in weg:
            verzeichnis.pop(a, None)
    summen["t"] = 0.0
    return zahl


NEUANFANG_MARKE = "neuanfang_2026_12_12"
NEUANFANG_TAGE = 10


def neuanfang_einmal():

    if not NUTZT_DB:
        if not tagescode._einst(NEUANFANG_MARKE):
            tagescode._einst(NEUANFANG_MARKE, str(heute()))
        return
    zahl = {}
    grenze_tag, grenze_ms = heute() - NEUANFANG_TAGE, jetzt_ms() - NEUANFANG_TAGE * 86400000


    with db_verbindung() as c:
        c.execute("CREATE TABLE IF NOT EXISTS tag_einst (k text PRIMARY KEY, v text NOT NULL)")
        if c.execute("SELECT 1 FROM tag_einst WHERE k = %s", (NEUANFANG_MARKE,)).fetchone():
            return
        zahl["post"] = c.execute("DELETE FROM post p USING faecher f WHERE f.adresse = p.adresse AND f.tag < %s", (grenze_tag,)).rowcount
        if c.execute("SELECT to_regclass('push')").fetchone()[0]:
            zahl["push"] = c.execute("DELETE FROM push WHERE t < %s OR adresse IN (SELECT adresse FROM faecher WHERE tag < %s)",
                                     (grenze_ms, grenze_tag)).rowcount
        zahl["faecher"] = c.execute("DELETE FROM faecher WHERE tag < %s", (grenze_tag,)).rowcount
        if c.execute("SELECT to_regclass('klingel')").fetchone()[0]:
            zahl["klingel"] = c.execute("DELETE FROM klingel WHERE t < %s", (grenze_ms,)).rowcount
        zahl["medien"] = c.execute("DELETE FROM medien WHERE bis <= %s", (jetzt_ms(),)).rowcount
        c.execute("INSERT INTO tag_einst (k, v) VALUES (%s, %s) ON CONFLICT (k) DO NOTHING", (NEUANFANG_MARKE, str(heute())))
        c.commit()
    print("  NEUANFANG 12.12.: einmal aufgeraeumt - " + ", ".join("%s %d" % (k, v) for k, v in sorted(zahl.items())), flush=True)


def neuanfang_start_tag():
    try:
        v = int(str(tagescode._einst(NEUANFANG_MARKE) or "").strip() or "0")
    except (ValueError, TypeError):
        return None
    return v if v > 20000 else None


def neuanfang_neue():
    t0 = neuanfang_start_tag()
    if t0 is None:
        return None, set()
    if NUTZT_DB:
        with db_verbindung() as c:
            neu = {z[0] for z in c.execute("SELECT adresse FROM faecher WHERE seit IS NOT NULL AND seit >= %s", (t0,)).fetchall()}
    else:
        neu = {a for a, t in ram_seit.items() if int(t) >= t0}
    return t0, neu


def db_zeichen(adresse):
    with db_verbindung() as c:
        zeile = c.execute("SELECT coalesce(sum(greatest(length(code), %s)), 0) FROM post WHERE adresse = %s", (MIN_ANRECHNUNG, adresse)).fetchone()
    return int(zeile[0]) if zeile else 0


def db_summen():

    with db_verbindung() as c:
        ges, n = c.execute("SELECT coalesce(sum(greatest(length(code), %s)), 0), count(*) FROM post", (MIN_ANRECHNUNG,)).fetchone()
        if not pf_angemeldet:
            unb = c.execute("SELECT coalesce(sum(greatest(length(code), %s)), 0) FROM post p"
                            " WHERE NOT EXISTS (SELECT 1 FROM faecher f WHERE f.adresse = p.adresse)", (MIN_ANRECHNUNG,)).fetchone()[0]
        else:
            zeilen = c.execute("SELECT adresse, coalesce(sum(greatest(length(code), %s)), 0) FROM post p"
                               " WHERE NOT EXISTS (SELECT 1 FROM faecher f WHERE f.adresse = p.adresse) GROUP BY adresse", (MIN_ANRECHNUNG,)).fetchall()
            unb = sum(int(z[1]) for z in zeilen if z[0] not in pf_angemeldet)
    return int(ges), int(unb), int(n)


def db_anzahl(adresse):
    with db_verbindung() as c:
        zeile = c.execute(
            "SELECT count(*) FROM post WHERE adresse = %s", (adresse,)
        ).fetchone()
    return int(zeile[0]) if zeile else 0


def db_anzahl_gross(adresse):
    with db_verbindung() as c:
        zeile = c.execute(
            "SELECT count(*) FROM post WHERE adresse = %s AND length(code) > %s", (adresse, CODE_MAX)
        ).fetchone()
    return int(zeile[0]) if zeile else 0


def db_einlegen(adresse, code, kurz=False):
    with db_verbindung() as c:
        z = c.execute(
            "INSERT INTO post (adresse, code, t, kurz) VALUES (%s, %s, %s, %s) RETURNING id",
            (adresse, code, jetzt_ms(), bool(kurz))
        ).fetchone()
        c.commit()
    return int(z[0]) if z else None


def db_abholen(adresse):

    with db_verbindung() as c:
        zeilen = c.execute(
            "DELETE FROM post WHERE id IN ("
            " SELECT id FROM ("
            "  SELECT id, sum(length(code)) OVER (ORDER BY id) AS s,"
            "         row_number() OVER (ORDER BY id) AS n"
            "  FROM post WHERE adresse = %s ORDER BY id LIMIT %s"
            " ) x WHERE x.s <= %s OR x.n = 1"
            ") RETURNING id, code, t",
            (adresse, ABHOLEN_MAX, ABHOLEN_ZEICHEN)
        ).fetchall()
        rest = db_verzeichnis_lesen(c, adresse) if zeilen else {}
        c.commit()
    verzeichnis_setzen(adresse, rest.get(adresse))
    zeilen = sorted(zeilen, key=lambda z: z[0])
    return [{"id": z[0], "code": z[1], "t": int(z[2])} for z in zeilen]


def db_lesen(adresse):

    with db_verbindung() as c:
        zeilen = c.execute(
            "SELECT id, code, t FROM ("
            "  SELECT id, code, t, sum(length(code)) OVER (ORDER BY id) AS s,"
            "         row_number() OVER (ORDER BY id) AS n"
            "  FROM post WHERE adresse = %s ORDER BY id LIMIT %s"
            ") x WHERE x.s <= %s OR x.n = 1 ORDER BY id",
            (adresse, ABHOLEN_MAX, ABHOLEN_ZEICHEN)
        ).fetchall()
    return [{"id": z[0], "code": z[1], "t": int(z[2])} for z in zeilen]


def db_quittieren(adresse, ids):

    with db_verbindung() as c:
        zeilen = c.execute("DELETE FROM post WHERE adresse = %s AND id = ANY(%s) RETURNING id, length(code)", (adresse, list(ids))).fetchall()
        rest = db_verzeichnis_lesen(c, adresse) if zeilen else None
        c.commit()
    if rest is not None:
        verzeichnis_setzen(adresse, rest.get(adresse))
    return [(z[0], int(z[1])) for z in zeilen]


def db_aufraeumen(grenze, grenze_kurz):
    with db_verbindung() as c:
        c.execute("DELETE FROM post WHERE t < %s OR (kurz AND t < %s)", (grenze, grenze_kurz))
        c.commit()
        return db_verzeichnis_lesen(c)

def db_verzeichnis_lesen(c, adresse=None):

    sql = ("SELECT adresse, min(t) FILTER (WHERE NOT kurz), min(t) FILTER (WHERE kurz) FROM post"
           + (" WHERE adresse = %s" if adresse else "") + " GROUP BY adresse")
    zeilen = c.execute(sql, (adresse,) if adresse else ()).fetchall()
    return {z[0]: [z[1], z[2]] for z in zeilen}


speicher = {}
speicher_zaehler = 0

def ram_anzahl(adresse):
    return len(speicher.get(adresse, []))


def ram_einlegen(adresse, code, kurz=False):
    global speicher_zaehler
    speicher_zaehler += 1
    speicher.setdefault(adresse, []).append(
        {"id": speicher_zaehler, "code": code, "t": jetzt_ms(), "kurz": bool(kurz)}
    )
    return speicher_zaehler


ram_bekannt = {}
ram_seit = {}


def ram_zeichen(adresse):
    return sum(anrechnung(len(e["code"])) for e in speicher.get(adresse, []))


def ram_summen():
    ges = unb = zeilen = 0
    for adresse, fach in speicher.items():
        n = sum(anrechnung(len(e["code"])) for e in fach)
        ges += n
        zeilen += len(fach)
        if adresse not in ram_bekannt and adresse not in pf_angemeldet:
            unb += n
    return ges, unb, zeilen


def ram_anzahl_gross(adresse):
    return sum(1 for e in speicher.get(adresse, []) if len(e["code"]) > CODE_MAX)


def ram_abholen(adresse):
    fach = speicher.get(adresse, [])
    n, summe = 0, 0
    for e in fach[:ABHOLEN_MAX]:
        if n and summe + len(e["code"]) > ABHOLEN_ZEICHEN:
            break
        summe += len(e["code"])
        n += 1
    raus = fach[:n]
    rest = fach[n:]
    if rest:
        speicher[adresse] = rest
    else:
        speicher.pop(adresse, None)
    return [{"id": e["id"], "code": e["code"], "t": e["t"]} for e in raus]


def ram_lesen(adresse):
    raus, summe = [], 0
    for e in speicher.get(adresse, [])[:ABHOLEN_MAX]:
        if raus and summe + len(e["code"]) > ABHOLEN_ZEICHEN:
            break
        summe += len(e["code"])
        raus.append({"id": e["id"], "code": e["code"], "t": e["t"]})
    return raus


def ram_quittieren(adresse, ids):
    ids, fach = set(ids), speicher.get(adresse, [])
    weg, rest = [e for e in fach if e["id"] in ids], [e for e in fach if e["id"] not in ids]
    if rest:
        speicher[adresse] = rest
    else:
        speicher.pop(adresse, None)
    return [(e["id"], len(e["code"])) for e in weg]


def ram_aufraeumen(grenze, grenze_kurz):
    for adresse in list(speicher.keys()):
        rest = [e for e in speicher[adresse]
                if e["t"] >= grenze and not (e.get("kurz") and e["t"] < grenze_kurz)]
        if rest:
            speicher[adresse] = rest
        else:
            speicher.pop(adresse, None)


verzeichnis = {}
verzeichnis_sperre = threading.Lock()


def verzeichnis_setzen(adresse, zeiten):
    with verzeichnis_sperre:
        if zeiten and (zeiten[0] is not None or zeiten[1] is not None):
            verzeichnis[adresse] = [zeiten[0], zeiten[1]]
        else:
            verzeichnis.pop(adresse, None)


def verzeichnis_laden():
    global verzeichnis
    if NUTZT_DB:
        with db_verbindung() as c:
            neu = db_verzeichnis_lesen(c)
        with verzeichnis_sperre:
            verzeichnis = neu


def einlegen(adresse, code, kurz=False):

    pid = (db_einlegen if NUTZT_DB else ram_einlegen)(adresse, code, kurz)
    if NUTZT_DB:
        with verzeichnis_sperre:
            z = verzeichnis.setdefault(adresse, [None, None])
            i = 1 if kurz else 0
            if z[i] is None:
                z[i] = jetzt_ms()
    return pid


def fach_hat_post(adresse):
    if not NUTZT_DB:
        return bool(speicher.get(adresse))
    with verzeichnis_sperre:
        return adresse in verzeichnis


def abholen(adresse):

    if not fach_hat_post(adresse):
        return []
    post = db_abholen(adresse) if NUTZT_DB else ram_abholen(adresse)
    if post:
        bestand_freigeben([e["id"] for e in post])
        summen["ges"] = max(0, summen["ges"] - sum(anrechnung(len(e["code"])) for e in post))
        summen["n"] = max(0, int(summen.get("n") or 0) - len(post))
    return post


def lesen(adresse):

    if not fach_hat_post(adresse):
        return []
    return db_lesen(adresse) if NUTZT_DB else ram_lesen(adresse)


def quittieren(adresse, ids):

    if not fach_hat_post(adresse):
        return 0
    weg = db_quittieren(adresse, ids) if NUTZT_DB else ram_quittieren(adresse, ids)
    if weg:
        bestand_freigeben([i for i, _ in weg])
        summen["ges"] = max(0, summen["ges"] - sum(anrechnung(n) for _, n in weg))
        summen["n"] = max(0, int(summen.get("n") or 0) - len(weg))
    return len(weg)


def anzahl(adresse):
    return (db_anzahl(adresse) if NUTZT_DB else ram_anzahl(adresse)) if fach_hat_post(adresse) else 0


def anzahl_gross(adresse):
    return (db_anzahl_gross(adresse) if NUTZT_DB else ram_anzahl_gross(adresse)) if fach_hat_post(adresse) else 0


def aufraeumen_noetig(grenze, grenze_kurz):

    if not NUTZT_DB:
        return True
    with verzeichnis_sperre:
        return any((z[0] is not None and z[0] < grenze) or (z[1] is not None and z[1] < grenze_kurz)
                   for z in verzeichnis.values())


def zeichen(adresse):
    if not fach_hat_post(adresse):
        return 0
    return db_zeichen(adresse) if NUTZT_DB else ram_zeichen(adresse)


bekannt = set()
bekannt_heute = set()


pf_angemeldet = {}
fenster_ip = {}
holen_ip = {}
DATEI_MERK = {}
GROSS_KENNUNG = {}
GZIP_ENDUNGEN = (".js", ".css", ".html", ".json", ".svg", ".webmanifest", ".txt")
HOLEN_ZEICHEN_10MIN = 3000000000
fenster_fach = {}
summen = {"ges": 0, "unb": 0, "n": 0, "t": 0.0}
SUMMEN_ABSTAND = 60


_VOL = {"b": 0}
_VOL_SPERRE = threading.Lock()


_VOL_ARTEN = {}
_VOL_ART = threading.local()
APK_CODEHAUS = "https://offk3y.github.io/app/download/"
def _vol_art_setzen(pfad, onion):
    try:
        weg = urlparse(pfad).path or "/"
        teile = [("*" if (len(t) > 16 or re.fullmatch(r"[0-9a-fA-F]{8,}|[0-9]+", t)) else t) for t in weg.split("/") if t]
        endung = os.path.splitext(weg)[1].lower()
        if teile[:1] == ["api"]:
            k = "/".join(teile[:3] if teile[1:2] == ["tag"] else teile[:2])
        elif endung == ".apk":
            k = "apk"
        elif teile[:1] == ["homepage"]:
            k = "homepage"
        elif teile[:1] == ["app"] or endung in (".js", ".html", ".css", ".json", ".webmanifest", ".png", ".svg", ".woff2", ".txt", ".der"):
            k = "app-dateien"
        else:
            k = "sonst"
        k = re.sub(r"[^a-z0-9/_*.-]", "", k.lower())[:40] or "sonst"
    except Exception:
        k = "sonst"
    _VOL_ART.a = ("tor " if onion else "web ") + k


def volumen_zaehlen(n):
    with _VOL_SPERRE:
        _VOL["b"] += int(n) + 300
        a = getattr(_VOL_ART, "a", "intern")
        if a in _VOL_ARTEN or len(_VOL_ARTEN) < 200:
            _VOL_ARTEN[a] = _VOL_ARTEN.get(a, 0) + int(n) + 300

def volumen_abgeben():
    with _VOL_SPERRE:
        n = _VOL["b"]
        _VOL["b"] = 0
    return n


def volumen_arten_abgeben():
    global _VOL_ARTEN
    with _VOL_SPERRE:
        a, _VOL_ARTEN = _VOL_ARTEN, {}
    return a


ABWEHR_TAGE = 90
ABWEHR_ARTEN_MAX = 300
ABWEHR_ARTEN_STUNDE = 100
ABWEHR_ABSTAND = 60
_ABW = {}
_ABW_RAM = {}
_ABW_SPERRE = threading.Lock()
_ABW_TABELLE = {"da": False}
_ABW_STUNDE = {"std": -1, "arten": set()}


def abwehr_weg_grob():

    return getattr(_VOL_ART, "a", "?").split("/")[0]


def abwehr(art, n=1):

    try:
        art = re.sub(r"[^a-z0-9 /_*.:-]", "", str(art).lower())[:60].strip() or "sonst"
        std = int(time.time() // 3600)
        with _ABW_SPERRE:
            if _ABW_STUNDE["std"] != std:
                _ABW_STUNDE["std"], _ABW_STUNDE["arten"] = std, set()
            arten = _ABW_STUNDE["arten"]
            if art not in arten and (len(arten) >= ABWEHR_ARTEN_STUNDE or len(_ABW) >= ABWEHR_ARTEN_MAX):
                art = "sonst"
            arten.add(art)
            _ABW[(std, art)] = _ABW.get((std, art), 0) + int(n)
    except Exception:
        pass

def abwehr_speichern():
    with _ABW_SPERRE:
        if not _ABW:
            return
        rest = dict(_ABW)
        _ABW.clear()
    if not NUTZT_DB:
        for k, v in rest.items():
            if k in _ABW_RAM or len(_ABW_RAM) < 5000:
                _ABW_RAM[k] = _ABW_RAM.get(k, 0) + v
        return
    try:
        with db_verbindung() as c:
            if not _ABW_TABELLE["da"]:
                c.execute("CREATE TABLE IF NOT EXISTS abwehr (std bigint NOT NULL, art text NOT NULL, n bigint NOT NULL, PRIMARY KEY (std, art))")
                _ABW_TABELLE["da"] = True
            for (std, art), n in rest.items():
                c.execute("INSERT INTO abwehr (std, art, n) VALUES (%s, %s, %s) ON CONFLICT (std, art) DO UPDATE SET n = abwehr.n + EXCLUDED.n",
                          (std, art, n))
            c.execute("DELETE FROM abwehr WHERE std < %s", (int(time.time() // 3600) - ABWEHR_TAGE * 24,))
            c.commit()
    except Exception as e:
        with _ABW_SPERRE:
            for k, v in rest.items():
                if k in _ABW or len(_ABW) < ABWEHR_ARTEN_MAX:
                    _ABW[k] = _ABW.get(k, 0) + v
        print("  Abwehr-Notiz nicht gespeichert: %s" % type(e).__name__, flush=True)


_FAHRT_START = int(time.time())


def fahrtenschreiber_bericht():
    jetzt = int(time.time())
    b = {"t": jetzt, "start": _FAHRT_START, "v": "v000000", "d": "0" * 64}
    try:
        with open(os.path.join(WEB_ORDNER, "siegel.txt"), "rb") as f:
            teile = f.read().split(b"\n", 2)
        if len(teile) == 3:
            v = teile[2].split(b"\n", 1)[0].decode("ascii", "replace")[2:]
            if re.fullmatch(r"v[0-9]{6,18}", v):
                b["v"], b["d"] = v, hashlib.sha256(teile[2]).hexdigest()
    except OSError:
        pass
    try:
        st = tagescode.SELBST_STATUS
        with open(st, encoding="utf-8") as f:
            b["konf"] = re.sub(r"[\x00-\x1f\x7f]", " ", f.read().strip())[:300]
        b["konf_alt"] = max(0, int(jetzt - os.path.getmtime(st)))
    except OSError:
        b["konf"], b["konf_alt"] = "keine Selbstpruefung auf diesem Rechner", 0
    abw = []
    if NUTZT_DB:
        try:
            with db_verbindung() as c:
                abw = c.execute("SELECT art, sum(n)::bigint FROM abwehr WHERE std >= %s GROUP BY art ORDER BY 2 DESC LIMIT 40",
                                (jetzt // 3600 - 24,)).fetchall()
        except Exception:
            abw = []
    else:
        std = jetzt // 3600 - 24
        summe = {}
        for (s, art), n in list(_ABW_RAM.items()):
            if s >= std:
                summe[art] = summe.get(art, 0) + n
        abw = sorted(summe.items(), key=lambda x: -x[1])[:40]
    b["abw"] = [[str(a)[:60], int(n)] for a, n in abw if re.fullmatch(r"[a-z0-9 /_*.:-]{1,60}", str(a))]
    b["abw_n"] = sum(n for _, n in b["abw"])
    return b


def abwehr_schleife():
    while True:
        time.sleep(ABWEHR_ABSTAND)
        try:
            abwehr_speichern()
        except Exception:
            pass


def bekannte_laden():
    global bekannt
    try:
        bekannt = db_bekannte_laden() if NUTZT_DB else set(ram_bekannt)
    except Exception:
        bekannt = set()


def kuriere_mit_tag(tage=BEKANNT_TAGE):

    grenze = heute() - tage
    if NUTZT_DB:
        with _faecher_sperre:
            if _faecher_merk["d"] is None:
                with db_verbindung() as c:
                    _faecher_merk["d"] = {z[0]: int(z[1]) for z in c.execute("SELECT adresse, tag FROM faecher").fetchall()}
            return {a: t for a, t in _faecher_merk["d"].items() if t >= grenze}
    return {a: int(t) for a, t in ram_bekannt.items() if int(t) >= grenze}


def kuriere_seit():

    if NUTZT_DB:
        with db_verbindung() as c:
            return {str(z[0])[:8]: int(z[1]) for z in c.execute("SELECT adresse, seit FROM faecher WHERE seit IS NOT NULL").fetchall()}
    return {str(a)[:8]: int(t) for a, t in ram_seit.items()}


NEU_BEKANNT_JE_ABSENDER = 5
NEU_BEKANNT_TAG = int(os.environ.get("NEU_BEKANNT_TAG", "400"))
ONION_NEU_BEKANNT = int(os.environ.get("ONION_NEU_BEKANNT", "100"))
_neu_bekannt = {"tag": 0, "ges": 0, "je": {}}


def bekannt_darf(adresse, absender):

    if adresse in bekannt:
        return True
    t = heute()
    if _neu_bekannt["tag"] != t:
        _neu_bekannt.update({"tag": t, "ges": 0, "je": {}})
    a = str(absender)
    grenze = ONION_NEU_BEKANNT if a == "onion" else NEU_BEKANNT_JE_ABSENDER
    if _neu_bekannt["ges"] >= NEU_BEKANNT_TAG or _neu_bekannt["je"].get(a, 0) >= grenze:
        return False
    _neu_bekannt["ges"] += 1
    _neu_bekannt["je"][a] = _neu_bekannt["je"].get(a, 0) + 1
    return True


POST_BEKANNT_JE_ABSENDER = 20
POST_BEKANNT_TAG = int(os.environ.get("POST_BEKANNT_TAG", "2000"))
_post_bekannt = {"tag": 0, "ges": 0, "je": {}}
_jung = {}
JUNG_S = 3 * 86400
def bekannt_darf_post(adresse, absender):
    if adresse in bekannt:
        return True
    t = heute()
    if _post_bekannt["tag"] != t:
        _post_bekannt.update({"tag": t, "ges": 0, "je": {}})
    a = str(absender)
    grenze = ONION_NEU_BEKANNT if a == "onion" else POST_BEKANNT_JE_ABSENDER
    if _post_bekannt["ges"] >= POST_BEKANNT_TAG or _post_bekannt["je"].get(a, 0) >= grenze:
        return False
    _post_bekannt["ges"] += 1
    _post_bekannt["je"][a] = _post_bekannt["je"].get(a, 0) + 1
    return True
def ist_jung(adresse):
    t = _jung.get(adresse)
    return bool(t) and time.time() - t < JUNG_S


def bekannt_merken(adresse, steckbrief=False):

    if adresse not in bekannt and not steckbrief:
        return
    if adresse not in bekannt:
        _jung[adresse] = time.time()
    if adresse in bekannt_heute:
        return
    bekannt.add(adresse)
    bekannt_heute.add(adresse)
    try:
        if NUTZT_DB:
            db_bekannt_merken(adresse)
        else:
            ram_bekannt[adresse] = heute()
            ram_seit.setdefault(adresse, heute())
    except Exception:
        bekannt_heute.discard(adresse)


def steckbrief_merken(adresse):

    with sperre:
        bekannt_merken(adresse, steckbrief=True)


def summen_holen():
    nun = time.time()
    if nun - summen["t"] >= SUMMEN_ABSTAND:
        try:
            if NUTZT_DB and not verzeichnis:
                summen["ges"], summen["unb"], summen["n"] = 0, 0, 0
            else:
                summen["ges"], summen["unb"], summen["n"] = db_summen() if NUTZT_DB else ram_summen()
            summen["t"] = nun
        except Exception:
            pass
    return summen


def fenster_putzen():

    grenze = time.time() - 600
    for d in (fenster_ip, fenster_fach):
        for k in list(d.keys()):
            rest = [e for e in d[k] if (e[0] if isinstance(e, tuple) else e) >= grenze]
            if rest:
                d[k] = rest
            else:
                d.pop(k, None)
    for k in list(holen_ip.keys()):
        rest = [e for e in holen_ip[k] if e[0] >= grenze]
        if rest: holen_ip[k] = rest
        else: holen_ip.pop(k, None)
    g8 = time.time() - AUFHEBEN_TAGE * 86400
    for d in (_anteil_ip, _unbek_ip):
        for k in list(d.keys()):
            rest = [e for e in d[k] if e[0] >= g8]
            if rest: d[k] = rest
            else: d.pop(k, None)
    for k in [k for k, t in _jung.items() if time.time() - t >= JUNG_S]:
        _jung.pop(k, None)
    bestand_putzen()
    pf_putzen()
    with push_sperre:
        for k in [k for k, t in push_zuletzt.items() if time.time() - t > 3600]:
            push_zuletzt.pop(k, None)
    if summen.get("tag") != heute():
        bekannt_heute.clear()
        summen["tag"] = heute()


ANTEIL_JUNG_MAX = 3000000000
ANTEIL_UNBEKANNT_MAX = 5000000
_anteil_ip = {}
_unbek_ip = {}


ONION_ANON_FAKTOR = max(1, int(os.environ.get("ONION_ANON_FAKTOR", "10") or "10"))


def onion_faktor(ip):
    return ONION_ANON_FAKTOR if ip == "onion" else 1


UNBEKANNT_BODEN = 300000


def unbekannt_anteil(ip):

    f = onion_faktor(ip)
    eigen = sum(e[1] for e in _unbek_ip.get(ip, []))
    frei = max(0, UNBEKANNT_ZEICHEN_MAX - int(summen.get("unb") or 0)) + eigen
    teil = frei // (2 if ip == "onion" else 4)
    return min(ANTEIL_UNBEKANNT_MAX * f, max(UNBEKANNT_BODEN * f, teil))
def pf_putzen(voll=False):
    grenze = time.time() - (AUFHEBEN_TAGE + 2) * 86400
    for k in [k for k, t in pf_angemeldet.items() if t < grenze]:
        pf_angemeldet.pop(k, None)
    if voll or len(pf_angemeldet) > PF_MERK_MAX:
        for k, t in sorted(pf_angemeldet.items(), key=lambda x: x[1])[:len(pf_angemeldet) // 2]:
            pf_angemeldet.pop(k, None)


PF_NEU_JE_ABSENDER = max(100, _umg_zahl("PF_NEU_JE_ABSENDER", 5000))
PF_NEU_ONION = max(PF_NEU_JE_ABSENDER, _umg_zahl("PF_NEU_ONION", PF_NEU_JE_ABSENDER * ONION_ANON_FAKTOR))
_pf_neu = {"tag": 0, "je": {}}
def pf_anmelden(ip, ids, nun):

    t = heute()
    if _pf_neu["tag"] != t:
        _pf_neu.update({"tag": t, "je": {}})
    k = absender_kennung(ip)
    grenze = PF_NEU_ONION if ip == "onion" else PF_NEU_JE_ABSENDER
    n, aus = _pf_neu["je"].get(k, 0), 0
    neue = [f for f in ids if f not in pf_angemeldet]
    if neue and len(pf_angemeldet) + len(neue) > PF_MERK_MAX:
        pf_putzen(True)
    for f in ids:
        if f in pf_angemeldet:
            pf_angemeldet[f] = nun
        elif n < grenze:
            pf_angemeldet[f] = nun
            n += 1
        else:
            aus += 1
    if n:
        _pf_neu["je"][k] = n
    return aus
def pf_bekannt(fach):
    return fach in bekannt or fach in pf_angemeldet or time.time() - PF_START < PF_SCHONFRIST


_ANTEIL_SCHL = secrets.token_bytes(16)
_bestand = {}
_zeile_von = {}


def absender_kennung(ip):
    return hmac.new(_ANTEIL_SCHL, str(ip).encode("utf-8"), hashlib.sha256).hexdigest()[:16]


def bestand_buchen(ip, pid, laenge, kurz=False):

    if pid is None:
        return
    k, n = absender_kennung(ip), anrechnung(laenge)
    b = _bestand.setdefault(k, [0, 0])
    b[0] += n
    b[1] += 1
    _zeile_von[pid] = (k, n, time.time(), bool(kurz))


def bestand_freigeben(pids):

    for pid in pids:
        e = _zeile_von.pop(pid, None)
        if not e:
            continue
        b = _bestand.get(e[0])
        if b:
            b[0] -= e[1]
            b[1] -= 1
            if b[0] <= 0 or b[1] <= 0:
                _bestand.pop(e[0], None)
def bestand_putzen():

    nun = time.time()
    weg = [pid for pid, e in _zeile_von.items()
           if nun - e[2] > AUFHEBEN_TAGE * 86400 or (e[3] and nun - e[2] > KURZ_STUNDEN * 3600)]
    bestand_freigeben(weg)


def anteil_grund(ip, laenge):

    eigen = _bestand.get(absender_kennung(ip)) or [0, 0]
    teiler = 2 if ip == "onion" else 4
    s = summen
    frei_z = max(0, GESAMT_ZEICHEN_MAX - int(s.get("ges") or 0)) + eigen[0]
    frei_n = max(0, ZEILEN_MAX - int(s.get("n") or 0)) + eigen[1]
    if eigen[0] + anrechnung(laenge) > max(ANTEIL_BODEN, frei_z // teiler):
        return "Zu viele Nachrichten liegen noch beim Server – bitte später nochmal"
    if eigen[1] + 1 > max(ANTEIL_ZEILEN_BODEN, frei_n // teiler):
        return "Zu viele Nachrichten liegen noch beim Server – bitte später nochmal"
    return None


def einwurf_erlaubt(ip, adresse, laenge, bek=None):

    nun = time.time()
    if bek is None:
        bek = adresse in bekannt
    laenge = anrechnung(laenge)
    f = onion_faktor(ip)
    if not bek and sum(e[1] for e in _unbek_ip.get(ip, [])) + laenge > unbekannt_anteil(ip):
        return "Briefkasten voll"
    if bek and ist_jung(adresse) and sum(e[1] for e in _anteil_ip.get(ip, [])) + laenge > ANTEIL_JUNG_MAX * f:
        return "Briefkasten voll"

    liste = [e for e in fenster_ip.get(ip, []) if e[0] >= nun - 600]
    fenster_ip[ip] = liste
    if sum(1 for e in liste if e[0] >= nun - 60) >= IP_PAKETE_MIN * f or sum(e[1] for e in liste) + laenge > IP_ZEICHEN_10MIN * f:
        return "Zu viele Nachrichten – bitte kurz warten"
    fach = [z for z in fenster_fach.get(adresse, []) if z >= nun - 60]
    fenster_fach[adresse] = fach
    if len(fach) >= FACH_PAKETE_MIN:
        return "Briefkasten voll"
    s = summen_holen()
    if s["ges"] + laenge > GESAMT_ZEICHEN_MAX or int(s.get("n") or 0) + 1 > ZEILEN_MAX:
        return "Server voll – bitte später nochmal"
    grund = anteil_grund(ip, laenge)
    if grund:
        return grund
    if not bek and s["unb"] + laenge > UNBEKANNT_ZEICHEN_MAX:
        return "Briefkasten voll"
    if zeichen(adresse) + laenge > FACH_ZEICHEN_MAX:
        return "Briefkasten voll"
    return None


def einwurf_zaehlen(ip, adresse, laenge, bek=None, pid=None, kurz=False):
    nun = time.time()
    if bek is None:
        bek = adresse in bekannt
    bestand_buchen(ip, pid, laenge, kurz)
    laenge = anrechnung(laenge)
    summen["n"] = int(summen.get("n") or 0) + 1
    fenster_ip.setdefault(ip, []).append((nun, laenge))
    if not bek:
        _unbek_ip.setdefault(ip, []).append((nun, laenge))
    elif ist_jung(adresse):
        _anteil_ip.setdefault(ip, []).append((nun, laenge))
    fenster_fach.setdefault(adresse, []).append(nun)
    summen["ges"] += laenge
    if not bek:
        summen["unb"] += laenge


try:
    from pywebpush import webpush, WebPushException
    from py_vapid import Vapid01
    PUSH_MOEGLICH = True
except Exception:
    PUSH_MOEGLICH = False

PUSH_JE_ADRESSE = 1
PUSH_ABSENDER = (os.environ.get("KURIER_ADRESSE", "").strip() or os.environ.get("RENDER_EXTERNAL_URL", "").strip()
                 or "https://offk3y.de")
push_vapid = None
push_oeffentlich = ""
ram_push = {}


def push_adresse_erlaubt(adresse):

    try:
        adm = tagescode._einst("admin_adr") or ""
    except Exception:
        return False
    return bool(adresse) and len(adm) == ADRESSE_LAENGE and hmac.compare_digest(str(adresse), adm)


def b64u(roh):
    return base64.urlsafe_b64encode(roh).rstrip(b"=").decode()
def push_vorbereiten():
    global push_vapid, push_oeffentlich
    if not PUSH_MOEGLICH:
        return
    from cryptography.hazmat.primitives import serialization
    if NUTZT_DB:
        with db_verbindung() as c:
            c.execute("CREATE TABLE IF NOT EXISTS einstellung (name text PRIMARY KEY, wert text NOT NULL)")
            c.execute("CREATE TABLE IF NOT EXISTS push ("
                      " endpoint text PRIMARY KEY, adresse text NOT NULL, abo text NOT NULL, t bigint NOT NULL)")
            c.execute("CREATE INDEX IF NOT EXISTS push_adresse ON push (adresse)")
            try:
                adm = tagescode._einst("admin_adr") or ""
            except Exception:
                adm = ""
            weg = c.execute("DELETE FROM push WHERE adresse <> %s RETURNING endpoint", (adm,)).fetchall()
            if weg:
                print("  A-neu-6: Push-Tabelle geleert (%d Anmeldungen mit Kurier-Adresse geloescht)" % len(weg), flush=True)
            zeile = c.execute("SELECT wert FROM einstellung WHERE name = 'vapid'").fetchone()
            if not zeile:
                neu = Vapid01()
                neu.generate_keys()
                c.execute("INSERT INTO einstellung (name, wert) VALUES ('vapid', %s) ON CONFLICT (name) DO NOTHING",
                          (tagescode.ruhe_zu("vapid", neu.private_pem().decode()),))
                zeile = c.execute("SELECT wert FROM einstellung WHERE name = 'vapid'").fetchone()
            c.commit()


        pem = tagescode.ruhe_auf("vapid", zeile[0])
        v = Vapid01.from_pem(pem.encode())
        if tagescode.ruhe_umstellen_noetig(zeile[0]):
            neu_wert = tagescode.ruhe_zu("vapid", pem)
            if tagescode.ruhe_auf("vapid", neu_wert) == pem:
                with db_verbindung() as c:
                    c.execute("UPDATE einstellung SET wert = %s WHERE name = 'vapid'", (neu_wert,))
                    c.commit()
                print("  A16: VAPID-Schluessel in der Datenbank jetzt verschlossen", flush=True)
        tagescode.ruhe_warnen("vapid")
    else:
        v = Vapid01()
        v.generate_keys()
    roh = v.public_key.public_bytes(serialization.Encoding.X962, serialization.PublicFormat.UncompressedPoint)
    push_vapid = v
    push_oeffentlich = b64u(roh)


def push_merken(adresse, abo):
    roh = json.dumps(abo, separators=(",", ":"))
    ep = abo["endpoint"]
    if NUTZT_DB:
        with db_verbindung() as c:
            c.execute("INSERT INTO push (endpoint, adresse, abo, t) VALUES (%s, %s, %s, %s)"
                      " ON CONFLICT (endpoint) DO UPDATE SET adresse = EXCLUDED.adresse, abo = EXCLUDED.abo, t = EXCLUDED.t",
                      (ep, adresse, roh, jetzt_ms()))
            c.execute("DELETE FROM push WHERE adresse = %s AND endpoint NOT IN ("
                      " SELECT endpoint FROM push WHERE adresse = %s ORDER BY t DESC LIMIT %s)",
                      (adresse, adresse, PUSH_JE_ADRESSE))
            c.commit()
    else:
        ram_push[ep] = {"adresse": adresse, "abo": roh, "t": jetzt_ms()}

def push_vergessen(endpoint, adresse=None):
    if NUTZT_DB:
        with db_verbindung() as c:
            if adresse:
                c.execute("DELETE FROM push WHERE endpoint = %s AND adresse = %s", (endpoint, adresse))
            else:
                c.execute("DELETE FROM push WHERE endpoint = %s", (endpoint,))
            c.commit()
    else:
        e = ram_push.get(endpoint)
        if e and (not adresse or e["adresse"] == adresse):
            ram_push.pop(endpoint, None)


def push_abos(adresse):
    if NUTZT_DB:
        with db_verbindung() as c:
            return c.execute("SELECT endpoint, abo FROM push WHERE adresse = %s", (adresse,)).fetchall()
    return [(ep, e["abo"]) for ep, e in ram_push.items() if e["adresse"] == adresse]


push_stand = {"letzt": "noch keiner"}


TOR_LISTE_URL = "https://check.torproject.org/torbulkexitlist"
TOR_LISTE_ALTER = 3 * 3600
tor_liste = {"ips": frozenset(), "zeit": 0.0, "laeuft": False}
tor_liste_sperre = threading.Lock()


def tor_liste_holen():
    try:
        with urllib.request.urlopen(urllib.request.Request(TOR_LISTE_URL, headers={"User-Agent": "offkey"}), timeout=20) as a:
            zeilen = a.read(4_000_000).decode("ascii", "ignore").split()
        ips = frozenset(z.strip() for z in zeilen if z.count(".") == 3 or ":" in z)
        if len(ips) > 100:
            tor_liste["ips"] = ips
            tor_liste["zeit"] = time.time()
    except Exception as e:
        print("Tor-Liste nicht geholt:", type(e).__name__, flush=True)
        tor_liste["zeit"] = time.time() - TOR_LISTE_ALTER + 300
    finally:
        tor_liste["laeuft"] = False


def ueber_tor(ip):

    with tor_liste_sperre:
        if not tor_liste["laeuft"] and time.time() - tor_liste["zeit"] > TOR_LISTE_ALTER:
            tor_liste["laeuft"] = True
            threading.Thread(target=tor_liste_holen, daemon=True).start()
    if not tor_liste["ips"]:
        return None
    return ip in tor_liste["ips"]


MEDIEN_GESAMT_MAX = 20000000000
MEDIEN_MERK_MAX = 60000000
medien_ram = {}
medien_merk = {}
medien_sperre = threading.Lock()


def medien_merken(mid, daten):
    with medien_sperre:
        medien_merk[mid] = daten
        while medien_merk and sum(len(v) for v in medien_merk.values()) > MEDIEN_MERK_MAX:
            medien_merk.pop(next(iter(medien_merk)))


MEDIEN_JE_MARKE = 4

MEDIEN_MARKEN_MAX = 1000


def medien_marke_pruefwert(marke):
    return hashlib.sha256(bytes.fromhex(marke)).hexdigest()[:32]


SCHEIN_STAPEL = 50
SCHEIN_TAG = 1500
SCHEIN_TAG_JUNG = MEDIEN_JUNG_TAG // GROSS_MAX
SCHEIN_MERK_MS = 60 * 86400 * 1000
_schein_je = {"tag": 0, "je": {}}
_schein_weg = {}
_schein_putz = {"tag": 0}
def _schein_schluessel():
    try:
        p, q = (int(x, 16) for x in os.environ.get("MEDIEN_SCHEIN", "").split("."))
        return p, q, p * q, pow(65537, -1, p - 1), pow(65537, -1, q - 1), pow(q, -1, p)
    except Exception:
        return None


SCHEIN = _schein_schluessel()


def schein_zahl(t):
    return int.from_bytes(b"".join(hashlib.sha256(("OFFK3Y-SCHEIN1|%d|%s" % (i, t)).encode()).digest() for i in range(8)), "big") % SCHEIN[2]
def scheine_unterschreiben(liste):
    p, q, n, dp, dq, qi = SCHEIN
    aus = []
    for b in liste:
        x = int.from_bytes(base64.urlsafe_b64decode(b + "=="), "big")
        if not 1 < x < n - 1:
            raise ValueError
        a, c = pow(x, dp, p), pow(x, dq, q)
        s = c + q * ((a - c) * qi % p)
        if pow(s, 65537, n) != x:
            raise ValueError
        aus.append(base64.urlsafe_b64encode(s.to_bytes(256, "big")).rstrip(b"=").decode())
    return aus

def schein_echt(s):
    if not SCHEIN or not isinstance(s, list) or len(s) != 2 or not all(isinstance(x, str) for x in s) or len(s[0]) != 32 or not IST_HEX.match(s[0]) or len(s[1]) != 342:
        return False
    try:
        u = int.from_bytes(base64.urlsafe_b64decode(s[1] + "=="), "big")
        return 1 < u < SCHEIN[2] and pow(u, 65537, SCHEIN[2]) == schein_zahl(s[0])
    except Exception:
        return False


def schein_einloesen(t):

    nun = jetzt_ms()
    putz = _schein_putz["tag"] != heute()
    if NUTZT_DB:
        with db_verbindung() as c:
            c.execute("CREATE TABLE IF NOT EXISTS schein_weg (t text PRIMARY KEY, z bigint NOT NULL)") if putz else None
            if putz:
                c.execute("DELETE FROM schein_weg WHERE z < %s", (nun - SCHEIN_MERK_MS,))
            neu = c.execute("INSERT INTO schein_weg (t, z) VALUES (%s, %s) ON CONFLICT DO NOTHING", (t, nun)).rowcount == 1
            c.commit()
        _schein_putz["tag"] = heute()
        return neu
    with medien_sperre:
        if t in _schein_weg:
            return False
        _schein_weg[t] = nun
        return True


def medien_ablegen(daten, rest, bis, marken=None):
    mid = secrets.token_hex(16)
    mk = json.dumps({h: MEDIEN_JE_MARKE for h in marken}) if marken else None
    if NUTZT_DB:
        with db_verbindung() as c:
            summe = c.execute("SELECT coalesce(sum(length(daten)), 0) FROM medien WHERE bis > %s", (jetzt_ms(),)).fetchone()[0]
            if summe + len(daten) > MEDIEN_GESAMT_MAX:
                return None
            c.execute("INSERT INTO medien (id, daten, bis, rest, marken) VALUES (%s, %s, %s, %s, %s)", (mid, daten, bis, rest, mk))
            c.commit()
        global medien_naechstes
        if medien_naechstes is not None:
            medien_naechstes = min(medien_naechstes, int(bis))
    else:
        with medien_sperre:
            if sum(len(v["daten"]) for v in medien_ram.values()) + len(daten) > MEDIEN_GESAMT_MAX:
                return None
            medien_ram[mid] = {"daten": daten, "bis": bis, "rest": rest, "marken": json.loads(mk) if mk else None}
    medien_merken(mid, daten)
    return mid


def _marke_verbrauchen(mk, marke):

    h = medien_marke_pruefwert(marke) if marke else ""
    if not h or int(mk.get(h) or 0) <= 0:
        return None
    mk[h] = int(mk[h]) - 1
    return mk, sum(int(v or 0) for v in mk.values())


def medien_holen(mid, marke=None):
    nun = jetzt_ms()
    if NUTZT_DB:
        with db_verbindung() as c:
            z = c.execute("SELECT rest, marken FROM medien WHERE id = %s AND bis > %s FOR UPDATE", (mid, nun)).fetchone()
            if not z:
                c.commit()
                with medien_sperre:
                    medien_merk.pop(mid, None)
                return None


            try:
                r = _marke_verbrauchen(json.loads(z[1]), marke) if z[1] is not None else None
            except ValueError:
                r = None
            if r is None:
                c.commit()
                return None
            uebrig = r[1]
            c.execute("UPDATE medien SET marken = %s WHERE id = %s", (json.dumps(r[0]), mid))
            daten = medien_merk.get(mid)
            if daten is None:
                zz = c.execute("SELECT daten FROM medien WHERE id = %s", (mid,)).fetchone()
                daten = zz[0] if zz else None
            if uebrig <= 0:
                c.execute("DELETE FROM medien WHERE id = %s", (mid,))
            c.commit()
        if uebrig <= 0:
            with medien_sperre:
                medien_merk.pop(mid, None)
        return daten
    with medien_sperre:
        e = medien_ram.get(mid)
        if not e or e["bis"] <= nun:
            medien_ram.pop(mid, None)
            return None
        r = _marke_verbrauchen(e["marken"], marke) if e.get("marken") is not None else None
        if r is None:
            return None
        uebrig = r[1]
        if uebrig <= 0:
            medien_ram.pop(mid, None)
        return e["daten"]


MEDIEN_NIE = 1 << 62
medien_naechstes = None


def medien_aufraeumen():
    global medien_naechstes
    nun = jetzt_ms()
    if NUTZT_DB:
        if medien_naechstes is not None and nun < medien_naechstes:
            return
        with db_verbindung() as c:
            weg = [z[0] for z in c.execute("DELETE FROM medien WHERE bis <= %s RETURNING id", (nun,)).fetchall()]
            z = c.execute("SELECT min(bis) FROM medien").fetchone()
            c.commit()
        medien_naechstes = int(z[0]) if z and z[0] is not None else MEDIEN_NIE
    else:
        with medien_sperre:
            weg = [k for k, v in medien_ram.items() if v["bis"] <= nun]
            for k in weg:
                medien_ram.pop(k, None)
    with medien_sperre:
        for k in weg:
            medien_merk.pop(k, None)


_SENDUNGEN = {}
_SENDUNG_SPERRE = threading.Lock()

def sendung_schon_da(schl):
    with _SENDUNG_SPERRE:
        t = _SENDUNGEN.get(schl)
        return bool(t and time.time() - t < 600)


def sendung_merken(schl):
    with _SENDUNG_SPERRE:
        nun = time.time()
        _SENDUNGEN[schl] = nun
        if len(_SENDUNGEN) > 20000:
            for k in [k for k, t in _SENDUNGEN.items() if nun - t >= 600]:
                del _SENDUNGEN[k]


def push_schicken(adresse, leise=False):

    if not push_vapid or not push_adresse_erlaubt(adresse):
        return
    try:
        abos = push_abos(adresse)
    except Exception:
        return
    push_an_abos(abos, leise, push_vergessen)


def klingel_schicken(k, leise=False):

    if not push_vapid:
        return
    with klingel_sperre:
        e = klingel_ram.get(k)
        abos = [(e["ep"], e["abo"])] if e else []
    push_an_abos(abos, leise, lambda ep: klingel_vergessen_ep(ep))

def push_an_abos(abos, leise, vergessen):
    for endpoint, abo in abos:
        if not ist_push_dienst(endpoint):
            push_stand["letzt"] = "uebersprungen (Dienst nicht erlaubt: %s)" % (urlparse(endpoint).hostname or "?").split(".", 1)[-1]
            continue
        try:
            webpush(subscription_info=json.loads(abo), data=("leise" if leise else None), vapid_private_key=push_vapid,
                    vapid_claims={"sub": PUSH_ABSENDER}, ttl=86400, headers={"Urgency": "normal" if leise else "high"}, timeout=15)
            push_stand["letzt"] = "ok"
        except WebPushException as e:
            status = getattr(getattr(e, "response", None), "status_code", 0)
            push_stand["letzt"] = "Push-Dienst lehnt ab (%s)" % status
            if status in (404, 410):
                try:
                    vergessen(endpoint)
                except Exception:
                    pass
        except Exception as e:
            push_stand["letzt"] = "Fehler beim Senden (%s)" % type(e).__name__


PUSH_DIENSTE = ("fcm.googleapis.com", "android.googleapis.com", "push.apple.com", "push.services.mozilla.com", "notify.windows.com")


def ist_push_dienst(ep):
    try:
        host = (urlparse(ep).hostname or "").lower()
    except Exception:
        return False
    return any(host == d or host.endswith("." + d) for d in PUSH_DIENSTE) or bool(re.fullmatch(r"jmt\d{1,3}\.google\.com", host))


KLINGEL_HALTEN = 45
KLINGEL_WARTER_MAX = 330
KLINGEL_WARTER_JE = 3
KLINGEL_MERK = 120
kw_sperre = threading.Lock()
kw_warter = {}
kw_je = {}
kw_letzt = {}
kw_quitt = {}
KLINGEL_QUITT = 2.5
_kw_nr = 0

class KlingelWarter:
    __slots__ = ("ev", "faecher", "n", "laut", "ersetzt")

    def __init__(self):
        self.ev, self.faecher, self.n, self.laut, self.ersetzt = threading.Event(), [], 0, 0, False


def _kw_uhr():
    global _kw_nr
    _kw_nr = max(_kw_nr + 1, time.time_ns() // 1000)
    return _kw_nr


def _kw_raus(w):
    k = kw_warter.pop(w, None)
    if k is not None:
        l = [x for x in kw_je.get(k, []) if x is not w]
        if l:
            kw_je[k] = l
        else:
            kw_je.pop(k, None)
def klingel_wecken(k, fach, laut):
    with kw_sperre:
        nr = _kw_uhr()
        alt = nr - KLINGEL_MERK * 1000000
        while kw_letzt:
            erste = next(iter(kw_letzt))
            if len(kw_letzt) <= 5000 and kw_letzt[erste][-1][0] >= alt:
                break
            del kw_letzt[erste]
            kw_quitt.pop(erste, None)
        l = [e for e in kw_letzt.pop(k, []) if e[0] >= alt][-49:]
        l.append((nr, bool(laut)))
        kw_letzt[k] = l
        for w in kw_je.get(k, ()):
            w.n += 1
            w.laut += 1 if laut else 0
            if fach not in w.faecher:
                w.faecher.append(fach)
            w.ev.set()
        return nr, bool(kw_je.get(k))

def klingel_push(k, nr, wartete, leise):

    if not wartete:
        push_anstossen("kl:" + k, leise)
        return

    def pruefen():
        with kw_sperre:
            da = kw_quitt.get(k, 0) >= nr
        if not da:
            push_anstossen("kl:" + k, leise)
    tm = threading.Timer(KLINGEL_QUITT, pruefen)
    tm.daemon = True
    tm.start()


def klingel_warten(k, q, halten=None):

    with kw_sperre:
        if q is not None and k in kw_letzt:
            kw_quitt[k] = max(kw_quitt.get(k, 0), q)
        if q is not None:
            offen = [e for e in kw_letzt.get(k, []) if e[0] > q and e[0] >= _kw_uhr() - KLINGEL_MERK * 1000000]
            if offen:
                return {"ok": True, "n": len(offen), "laut": sum(1 for e in offen if e[1]), "f": [], "q": _kw_uhr()}
        while len(kw_je.get(k, ())) >= KLINGEL_WARTER_JE or len(kw_warter) >= KLINGEL_WARTER_MAX:
            weg = kw_je[k][0] if len(kw_je.get(k, ())) >= KLINGEL_WARTER_JE else next(iter(kw_warter))
            _kw_raus(weg)
            weg.ersetzt = True
            weg.ev.set()
        w = KlingelWarter()
        kw_warter[w] = k
        kw_je.setdefault(k, []).append(w)
    w.ev.wait(KLINGEL_HALTEN if halten is None else halten)
    with kw_sperre:
        _kw_raus(w)
        aus = {"ok": True, "n": w.n, "laut": w.laut, "f": w.faecher, "q": _kw_uhr()}
    if w.ersetzt:
        aus["ersetzt"] = True
    return aus


push_sperre = threading.Lock()
push_zuletzt = {}
push_wartet = {}


def push_anstossen(adresse, leise=False):

    with push_sperre:
        nun = time.time()
        vorher = push_zuletzt.get(adresse, 0.0)
        if nun - vorher >= PUSH_ABSTAND:
            push_zuletzt[adresse] = nun
            threading.Thread(target=klingeln, args=(adresse, leise), daemon=True).start()
            return
        if adresse in push_wartet:
            push_wartet[adresse] = push_wartet[adresse] and leise
            return
        push_wartet[adresse] = leise

    def spaeter():
        with push_sperre:
            l = push_wartet.pop(adresse, False)
            push_zuletzt[adresse] = time.time()
        klingeln(adresse, l)
    tm = threading.Timer(PUSH_ABSTAND - (nun - vorher), spaeter)
    tm.daemon = True
    tm.start()


def klingeln(ziel, leise=False):

    if ziel.startswith("kl:"):
        klingel_schicken(ziel[3:], leise)
    else:
        push_schicken(ziel, leise)


KLINGEL_JE_ABO = 2
KLINGEL_TAGE = 40
KLINGEL_MAX = 100000
klingel_ram = {}
klingel_sperre = threading.Lock()


def klingel_laden():

    if not NUTZT_DB:
        return
    grenze = jetzt_ms() - KLINGEL_TAGE * 86400000
    with db_verbindung() as c:
        c.execute("CREATE TABLE IF NOT EXISTS klingel (k text PRIMARY KEY, abo text NOT NULL, t bigint NOT NULL)")
        c.execute("DELETE FROM klingel WHERE t < %s", (grenze,))
        zeilen = c.execute("SELECT k, abo, t FROM klingel").fetchall()
        c.commit()
    neu = {}
    for k, abo, t in zeilen:
        try:
            neu[k] = {"abo": abo, "ep": json.loads(abo).get("endpoint", ""), "t": int(t)}
        except Exception:
            continue
    with klingel_sperre:
        klingel_ram.clear()
        klingel_ram.update(neu)

def ist_klingel(k):
    with klingel_sperre:
        return k in klingel_ram


def klingel_merken(k, abo):
    roh = json.dumps(abo, separators=(",", ":"))
    ep, nun = abo["endpoint"], jetzt_ms()
    with klingel_sperre:
        alt = klingel_ram.get(k)
        if alt and alt["abo"] == roh and nun - alt["t"] < 86400000:
            return True
        if not alt and len(klingel_ram) >= KLINGEL_MAX:
            grenze = nun - KLINGEL_TAGE * 86400000
            for x in [x for x, e in klingel_ram.items() if e["t"] < grenze]:
                klingel_ram.pop(x, None)
            if len(klingel_ram) >= KLINGEL_MAX:
                return False
        klingel_ram[k] = {"abo": roh, "ep": ep, "t": nun}
        gleich = sorted([x for x, e in klingel_ram.items() if e["ep"] == ep], key=lambda x: klingel_ram[x]["t"], reverse=True)
        weg = gleich[KLINGEL_JE_ABO:]
        for x in weg:
            klingel_ram.pop(x, None)
    if NUTZT_DB:
        with db_verbindung() as c:
            c.execute("INSERT INTO klingel (k, abo, t) VALUES (%s, %s, %s)"
                      " ON CONFLICT (k) DO UPDATE SET abo = EXCLUDED.abo, t = EXCLUDED.t", (k, roh, nun))
            for x in weg:
                c.execute("DELETE FROM klingel WHERE k = %s", (x,))
            c.commit()
    return True


def klingel_vergessen(k):
    with klingel_sperre:
        da = klingel_ram.pop(k, None) is not None
    if da and NUTZT_DB:
        with db_verbindung() as c:
            c.execute("DELETE FROM klingel WHERE k = %s", (k,))
            c.commit()


def klingel_vergessen_ep(ep):

    with klingel_sperre:
        weg = [x for x, e in klingel_ram.items() if e["ep"] == ep]
    for x in weg:
        klingel_vergessen(x)


def klingel_putzen():
    grenze = jetzt_ms() - KLINGEL_TAGE * 86400000
    with klingel_sperre:
        weg = [x for x, e in klingel_ram.items() if e["t"] < grenze]
        for x in weg:
            klingel_ram.pop(x, None)
    if weg and NUTZT_DB:
        with db_verbindung() as c:
            c.execute("DELETE FROM klingel WHERE t < %s", (grenze,))
            c.commit()


def ist_abo(abo):
    if not isinstance(abo, dict):
        return False
    ep, keys = abo.get("endpoint"), abo.get("keys")
    return (isinstance(ep, str) and ep.startswith("https://") and ist_push_dienst(ep) and len(ep) < 1000 and isinstance(keys, dict)
            and isinstance(keys.get("p256dh"), str) and isinstance(keys.get("auth"), str)
            and len(keys["p256dh"]) < 200 and len(keys["auth"]) < 100)


letztes_aufraeumen = 0.0


def vielleicht_aufraeumen():

    global letztes_aufraeumen
    nun = time.time()
    if nun - letztes_aufraeumen < AUFRAEUM_ABSTAND:
        return
    letztes_aufraeumen = nun
    grenze = jetzt_ms() - AUFHEBEN_TAGE * 24 * 60 * 60 * 1000
    grenze_kurz = jetzt_ms() - KURZ_STUNDEN * 60 * 60 * 1000
    try:
        if NUTZT_DB:
            vorrat_putzen()
            if aufraeumen_noetig(grenze, grenze_kurz):
                with sperre:
                    neu = db_aufraeumen(grenze, grenze_kurz)
                    with verzeichnis_sperre:
                        verzeichnis.clear()
                        verzeichnis.update(neu)
        else:
            ram_aufraeumen(grenze, grenze_kurz)
        with sperre:
            fenster_putzen()
        medien_aufraeumen()
        klingel_putzen()
    except Exception:

        pass


def adresse_aus_geheim(geheim):

    return hashlib.sha256(bytes.fromhex(geheim)).hexdigest()[:ADRESSE_LAENGE]


def ist_adresse(wert):
    return isinstance(wert, str) and len(wert) == ADRESSE_LAENGE and bool(IST_HEX.match(wert))


BRIEF_SIEGEL = "BK_lOud5XoFA4_lu-w4lHmCJd7diHeNYSf3zT0Fs8wj6S_72lK1XSiw668oQAbB5JMuUYYmE3vFibQ9xd1PFdbE"


def brief_binden(adr, kennung, pub, sig, nachweis=""):
    import tag_krypto as K
    try:
        i, p, g = bytes.fromhex(kennung), K.von_b64u(pub), K.von_b64u(sig)
    except Exception:
        return {"ok": False, "fehler": "kaputt"}
    if len(i) != 8 or len(p) != 65 or len(g) != 64 or not K.ecdsa_pruefen(K.von_b64u(BRIEF_SIEGEL), b"SB1" + i + p, g):
        return {"ok": False, "fehler": "unecht"}
    with tagescode._sperre:
        m = tagescode._json_einst("schluesselbriefe")
        e = m.get(kennung)
        if e and e.get("a") != adr:
            return {"ok": False, "fehler": "benutzt"}
        if kennung in tagescode._json_einst("brief_sperre"):
            return {"ok": False, "fehler": "gesperrt"}
        if not e:
            m[kennung] = {"a": adr, "t": int(time.time()), "g": 1}
            tagescode._einst("schluesselbriefe", json.dumps(m))
            e = m[kennung]
            tagescode._rueck_ev(["sb", "kb-" + kennung, adr[:8], e["t"] // 86400])


        if (not e.get("b2") and re.fullmatch(r"[0-9a-f]{64}", nachweis) and tagescode._einst("mf_da") == "1"
                and time.time() - int(e.get("nt") or 0) > 3 * 86400):
            e["nt"] = int(time.time())
            tagescode._einst("schluesselbriefe", json.dumps(m))
            tagescode._rueck_ev(["sb", "kb-" + kennung, adr[:8], int(e["t"]) // 86400, "n-" + adr + "-" + nachweis])
        schein = str(e.get("b2") or "")


    return {"ok": True, "b2": schein}


def ist_geheim(wert):
    return isinstance(wert, str) and len(wert) == GEHEIM_LAENGE and bool(IST_HEX.match(wert))


TYPEN = {
    ".html": "text/html; charset=utf-8",
    ".js": "text/javascript; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".mp4": "video/mp4",
    ".webm": "video/webm",
    ".apk": "application/vnd.android.package-archive",
    ".webmanifest": "application/manifest+json; charset=utf-8",
    ".json": "application/json; charset=utf-8",
    ".asc": "text/plain; charset=utf-8",
}

PLATZHALTER = """<!doctype html>
<html lang="de"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>OffKey</title>
<style>
 body{font-family:system-ui,sans-serif;background:#111;color:#eee;
      margin:0;display:flex;min-height:100vh;align-items:center;
      justify-content:center;text-align:center;padding:24px}
 .k{max-width:30rem} h1{font-size:1.4rem;margin:0 0 .8rem}
 p{line-height:1.6;color:#bbb} code{color:#7fd}
</style></head><body><div class="k">
<h1>OffKey laeuft</h1>
<p>Der Briefkasten ist erreichbar. Eine Bedienseite ist hier noch nicht
hinterlegt.</p>
<p>Dafuer den Ordner <code>web</code> neben <code>kurier.py</code> anlegen und
darin eine <code>index.html</code> ablegen.</p>
<p>Lebenszeichen: <code>/api/hallo</code></p>
</div></body></html>
"""


codec_besuche = {"tage": None, "geschrieben": 0.0}
codec_besuche_sperre = threading.Lock()


def codec_besuche_lesen():
    with codec_besuche_sperre:
        if codec_besuche["tage"] is None:
            try:
                codec_besuche["tage"] = {str(k): int(v) for k, v in tagescode._json_einst("codec_besuche").items()}
            except Exception:
                codec_besuche["tage"] = {}
        return dict(codec_besuche["tage"])
def codec_besuche_wegschreiben():
    with codec_besuche_sperre:
        t = codec_besuche["tage"]
        if t is None:
            return
        for k in sorted(t, key=int)[:-90]:
            t.pop(k, None)
        codec_besuche["geschrieben"] = time.time()
        daten = json.dumps(t)
    try:
        tagescode._einst("codec_besuche", daten)
    except Exception:
        pass


def codec_besuch_zaehlen():
    codec_besuche_lesen()
    with codec_besuche_sperre:
        tag = str(tagescode.heute())
        codec_besuche["tage"][tag] = codec_besuche["tage"].get(tag, 0) + 1
        faellig = time.time() - codec_besuche["geschrieben"] > 60
    if faellig:
        codec_besuche_wegschreiben()


kanal_besuche = {"tage": None, "geschrieben": 0.0}
kanal_besuche_sperre = threading.Lock()

def kanal_besuche_lesen():
    with kanal_besuche_sperre:
        if kanal_besuche["tage"] is None:
            try:
                kanal_besuche["tage"] = {str(t): {str(k): int(n) for k, n in dict(v).items()} for t, v in tagescode._json_einst("kanal_besuche").items()}
            except Exception:
                kanal_besuche["tage"] = {}
        return {t: dict(v) for t, v in kanal_besuche["tage"].items()}


def kanal_besuche_wegschreiben():
    with kanal_besuche_sperre:
        t = kanal_besuche["tage"]
        if t is None:
            return
        for k in sorted(t, key=int)[:-90]:
            t.pop(k, None)
        kanal_besuche["geschrieben"] = time.time()
        daten = json.dumps(t)
    try:
        tagescode._einst("kanal_besuche", daten)
    except Exception:
        pass


def kanal_besuch_zaehlen(kennung):
    kennung = str(kennung or "").lower()
    if not re.fullmatch(r"[a-z0-9_-]{1,16}", kennung):
        return
    kanal_besuche_lesen()
    with kanal_besuche_sperre:
        tag = kanal_besuche["tage"].setdefault(str(tagescode.heute()), {})
        if kennung not in tag and len(tag) >= 60:
            return
        tag[kennung] = tag.get(kennung, 0) + 1
        faellig = time.time() - kanal_besuche["geschrieben"] > 60
    if faellig:
        kanal_besuche_wegschreiben()

FILM_ORDNER = os.environ.get("KURIER_FILM_ORDNER") or "/srv/offk3y-film"
FILM_WEG = re.compile(r"/film/v5/(spot[12](?:\.webm|_hevc\.mp4|\.mp4))")


def film_suchen(weg):
    m = FILM_WEG.fullmatch(weg)
    ziel = os.path.join(FILM_ORDNER, "v5", m.group(1)) if m else None
    return ziel if ziel and os.path.isfile(ziel) else None


def datei_suchen(weg):

    weg = unquote(weg.split("?", 1)[0].split("#", 1)[0])


    if weg in ("", "/"):
        weg = "/homepage/index.html"
    elif weg in ("/codec2026", "/codec2026/"):
        weg = "/homepage/codec2026.html"
    elif weg in ("/technik", "/technik/"):
        weg = "/homepage/technik.html"
    elif weg.startswith("/app/"):
        weg = weg[4:]
        if weg in ("", "/"):
            weg = "/index.html"
    teile = [t for t in weg.split("/") if t not in ("", ".")]
    if any(t == ".." for t in teile):
        return None
    if teile and teile[0].lower() == "_server":
        return None
    ziel = os.path.normpath(os.path.join(WEB_ORDNER, *teile))

    wurzel = os.path.normpath(WEB_ORDNER) + os.sep
    if not (ziel + os.sep).startswith(wurzel):
        return None
    if os.path.isdir(ziel):
        ziel = os.path.join(ziel, "index.html")
    if not os.path.isfile(ziel):


        kurz = weg.rstrip(".,;:!?)]}'\"*>»“”")
        if kurz != weg and kurz:
            return datei_suchen(kurz)
        return None
    return ziel


_OHNE = {}


def ohne_kommentare_bytes(pfad, endung, roh):

    if endung not in (".js", ".css", ".html") or (os.sep + "lib" + os.sep) in pfad:
        return roh
    try:
        zeit = os.path.getmtime(pfad)
        alt = _OHNE.get(pfad)
        if alt and alt[0] == zeit:
            return alt[1]
        neu = ohne_kommentare(roh.decode("utf-8"), endung).encode("utf-8")
        _OHNE[pfad] = (zeit, neu)
        return neu
    except Exception as e:
        print("  Kommentar-Filter FEHLER bei %s: %s - Datei NICHT ausgeliefert (E-neu-10)" % (os.path.basename(pfad), type(e).__name__), flush=True)
        return None


class _OhneInhalt:
    def write(self, d): return len(d)
    def flush(self): pass


KOPF_FRIST = 10
KOERPER_GNADE = 15


KOERPER_RATE = max(1000, _umg_zahl("KOERPER_RATE", 3000))


GROSS_PLATTE_MAX = max(20000000, _umg_zahl("GROSS_PLATTE_MAX", 3000000000))
_gross_platte = {"n": 0}
_gross_platte_sperre = threading.Lock()


class _FristLeser(io.RawIOBase):


    def __init__(self, sock, grund_frist):
        super().__init__()
        self.sock, self.grund = sock, grund_frist
        self.phase, self.frist, self.k_start, self.k_gelesen = "leer", None, 0.0, 0

    def readable(self):
        return True

    def anfrage_beginnt(self):
        self.phase, self.frist = "leer", None

    def koerper_beginnt(self):
        self.phase, self.k_start, self.k_gelesen = "koerper", time.time(), 0

    def _abwehr_langsam(self):

        if self.phase != "leer":
            abwehr("zu langsam %s %s" % (self.phase, getattr(_VOL_ART, "a", "?")))

    def readinto(self, b):
        nun = time.time()
        if self.phase == "leer":
            rest = self.grund
        elif self.phase == "kopf":
            rest = self.frist - nun
        else:
            rest = self.k_start + KOERPER_GNADE + self.k_gelesen / KOERPER_RATE - nun
        if rest <= 0:
            self._abwehr_langsam()
            raise socket.timeout("Frist abgelaufen")
        self.sock.settimeout(min(self.grund, max(0.05, rest)))
        try:
            n = self.sock.recv_into(b)
        except socket.timeout:
            self._abwehr_langsam()
            raise
        if n and self.phase == "leer":
            self.phase, self.frist = "kopf", time.time() + KOPF_FRIST
        elif n and self.phase == "koerper":
            self.k_gelesen += n
        return n
class Server(BaseHTTPRequestHandler):
    server_version = "offkey"

    def setup(self):

        super().setup()
        try:
            self.rfile.close()
        except Exception:
            pass
        self.frist_leser = _FristLeser(self.connection, self.timeout or 30)
        self.rfile = io.BufferedReader(self.frist_leser, 65536)

    def handle_one_request(self):
        _VOL_ART.a = ("tor " if self.ueber_onion else "web ") + "anfrage"
        self.frist_leser.anfrage_beginnt()
        self.connection.settimeout(self.timeout or 30)
        super().handle_one_request()

    def parse_request(self):
        ok = super().parse_request()
        if ok:
            self.frist_leser.koerper_beginnt()
            self.connection.settimeout(self.timeout or 30)
        return ok
    sys_version = ""
    ueber_onion = False
    onion_tls = False
    timeout = 30


    def cors(self):

        h = (self.headers.get("Origin") or "").strip()
        if h and herkunft_erlaubt(h):
            self.send_header("Access-Control-Allow-Origin", h)
            self.send_header("Access-Control-Allow-Credentials", "true")
            self.send_header("Vary", "Origin")
        self.send_header("Access-Control-Allow-Methods", "POST, GET, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.send_header("Access-Control-Max-Age", "86400")

    def send_response(self, code, message=None):

        if code >= 400 and code not in (404, 503):
            abwehr("%d %s" % (code, getattr(_VOL_ART, "a", "?")))
        super().send_response(code, message)

    def antwort(self, daten, code=200):
        roh = json.dumps(daten, ensure_ascii=False).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(roh)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("Strict-Transport-Security", "max-age=63072000; includeSubDomains")
        self.cors()
        self.end_headers()
        self.wfile.write(roh)
        volumen_zaehlen(len(roh))

    def absender_ip(self):


        if self.ueber_onion:

            for teil in (self.headers.get("Cookie") or "").split(";"):
                k, _, w = teil.strip().partition("=")
                if k == "nid":
                    n = nid_aus_cookie(w)
                    if n:
                        return "onion|" + n
            return "onion"


        cf = (self.headers.get("CF-Connecting-IP") or "").strip()
        if cf and len(cf) <= 64 and re.fullmatch(r"[0-9a-fA-F:.]+", cf):
            return cf

        if (self.headers.get("X-Forwarded-For") or "").strip():
            return "ohne-cf"
        return self.client_address[0]

    def datei_ausliefern(self, pfad):
        endung = os.path.splitext(pfad)[1].lower()
        typ = TYPEN.get(endung, "application/octet-stream")
        if endung in (".mp4", ".webm", ".apk"):
            self.video_ausliefern(pfad, typ)
            return


        try:
            st = os.stat(pfad)
        except OSError:
            self.antwort({"ok": False, "fehler": "nicht lesbar"}, 404)
            return
        merk = DATEI_MERK.get(pfad)
        if not merk or merk[0] != (st.st_mtime_ns, st.st_size):
            try:
                with open(pfad, "rb") as f:
                    roh = f.read()
            except OSError:
                self.antwort({"ok": False, "fehler": "nicht lesbar"}, 404)
                return
            roh = ohne_kommentare_bytes(pfad, endung, roh)
            if roh is None:
                self.antwort({"ok": False, "fehler": "Datei gerade nicht verfuegbar"}, 500)
                return
            gz = gzip.compress(roh, 6) if endung in GZIP_ENDUNGEN and len(roh) > 1024 else None
            merk = ((st.st_mtime_ns, st.st_size), roh, '"' + hashlib.sha256(roh).hexdigest()[:20] + '"', gz)
            DATEI_MERK[pfad] = merk
        _, roh, kennung, gz = merk
        gepackt = gz is not None and "gzip" in (self.headers.get("Accept-Encoding") or "")


        frage = (self.headers.get("If-None-Match") or "").replace("W/", "").replace("-gz", "")
        if kennung in [x.strip() for x in frage.split(",")]:
            self.send_response(304)
            self.send_header("ETag", kennung)
            self.send_header("Cache-Control", "no-cache")
            self.cors()
            self.end_headers()
            return
        daten = gz if gepackt else roh
        self.send_response(200)
        self.send_header("Content-Type", typ)
        self.send_header("Content-Length", str(len(daten)))
        self.send_header("Cache-Control", "no-cache")
        self.send_header("ETag", kennung)
        if gz is not None:
            self.send_header("Vary", "Accept-Encoding")
        if gepackt:
            self.send_header("Content-Encoding", "gzip")
        self.schutz(typ, homepage=os.sep + "homepage" + os.sep in os.path.normpath(pfad))
        self.cors()
        self.end_headers()
        self.wfile.write(daten)
        volumen_zaehlen(len(daten))

    def datei_kennung(self, pfad):

        try:
            st = os.stat(pfad)
            stand = (st.st_mtime_ns, st.st_size)
            merk = GROSS_KENNUNG.get(pfad)
            if merk and merk[0] == stand:
                return merk[1]
            h = hashlib.sha256()
            with open(pfad, "rb") as f:
                for stueck in iter(lambda: f.read(1048576), b""):
                    h.update(stueck)
            kennung = '"' + h.hexdigest()[:20] + '"'
            if len(GROSS_KENNUNG) > 50:
                GROSS_KENNUNG.clear()
            GROSS_KENNUNG[pfad] = (stand, kennung)
            return kennung
        except OSError:
            return ""

    def video_ausliefern(self, pfad, typ):

        try:
            groesse = os.path.getsize(pfad)
        except OSError:
            self.antwort({"ok": False, "fehler": "nicht lesbar"}, 404)
            return


        kennung = self.datei_kennung(pfad)
        bereich = (self.headers.get("Range") or "").strip()
        frage = (self.headers.get("If-None-Match") or "").replace("W/", "")
        if kennung and not bereich and kennung in [x.strip() for x in frage.split(",")]:
            self.send_response(304)
            self.send_header("ETag", kennung)
            self.send_header("Cache-Control", "public, max-age=604800")
            self.cors()
            self.end_headers()
            return
        anfang, ende, teil = 0, groesse - 1, False
        m = re.match(r"bytes=(\d*)-(\d*)$", bereich)
        if m and (m.group(1) or m.group(2)):
            if m.group(1):
                anfang = int(m.group(1))
                ende = min(int(m.group(2)), groesse - 1) if m.group(2) else groesse - 1
            else:
                anfang = max(0, groesse - int(m.group(2)))
            if anfang >= groesse or anfang > ende:
                self.send_response(416)
                self.send_header("Content-Range", "bytes */%d" % groesse)
                self.send_header("Content-Length", "0")
                self.end_headers()
                return
            teil = True
        laenge = ende - anfang + 1
        self.send_response(206 if teil else 200)
        self.send_header("Content-Type", typ)
        self.send_header("Accept-Ranges", "bytes")
        self.send_header("Content-Length", str(laenge))
        if teil:
            self.send_header("Content-Range", "bytes %d-%d/%d" % (anfang, ende, groesse))
        self.send_header("Cache-Control", "public, max-age=604800")
        if kennung:
            self.send_header("ETag", kennung)
        if pfad.lower().endswith(".apk"):
            self.send_header("Content-Disposition", 'attachment; filename="%s"' % os.path.basename(pfad))
        self.schutz(typ)
        self.cors()
        self.end_headers()
        with open(pfad, "rb") as f:
            f.seek(anfang)
            rest = laenge
            while rest > 0:
                stueck = f.read(min(262144, rest))
                if not stueck:
                    self.close_connection = True
                    break
                try:
                    self.wfile.write(stueck)
                except (BrokenPipeError, ConnectionResetError):
                    self.close_connection = True
                    break
                rest -= len(stueck)
                volumen_zaehlen(len(stueck))
    def schutz(self, typ, homepage=False):


        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("X-Frame-Options", "DENY")
        self.send_header("Strict-Transport-Security", "max-age=63072000; includeSubDomains")
        self.send_header("Referrer-Policy", "no-referrer")

        self.send_header("Permissions-Policy", "camera=(self), microphone=(self), accelerometer=(self), gyroscope=(self), magnetometer=(self), "
                         "geolocation=(), payment=(), usb=(), serial=(), bluetooth=(), midi=(), display-capture=()")
        self.send_header("Cross-Origin-Opener-Policy", "same-origin")
        self.send_header("Cross-Origin-Resource-Policy", "same-origin")
        if typ.startswith("text/html") and not self.ueber_onion and onion_stand["laeuft"] and onion_stand["adresse"]:
            self.send_header("Onion-Location", "http://" + onion_stand["adresse"] + self.path)
        if typ.startswith("text/html"):


            ua = self.headers.get("User-Agent") or ""
            m = re.search(r"(?:iPhone|iPad|iPod).*? OS (\d+)_", ua)
            ev = " 'unsafe-eval'" if (m and int(m.group(1)) < 16) else ""
            self.send_header("Content-Security-Policy", "default-src 'self'; script-src 'self'" + ev + " 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; media-src 'self' blob:" + "; connect-src 'self'" + (" https://mempool.space" if not homepage else "") + "; worker-src 'self'; manifest-src 'self'; object-src 'none'; frame-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'")

    def seite_ausliefern(self, text, code=200):
        roh = text.encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.send_header("Content-Length", str(len(roh)))
        self.send_header("Cache-Control", "no-store")
        self.schutz("text/html")
        self.cors()
        self.end_headers()
        self.wfile.write(roh)
        volumen_zaehlen(len(roh))


    def tuer_zu(self, weg):


        if self.ueber_onion:
            return False
        for _ in range(3):
            w2 = unquote(weg)
            if w2 == weg:
                break
            weg = w2
        host = (self.headers.get("Host") or "").strip().lower()
        if not NUTZT_DB and _TUER_OFFEN_HOST.match(host):
            return False
        if weg.startswith("/api/") or weg.startswith("/homepage/") or weg.startswith("/lib/"):
            return False
        if weg.startswith("/app/") or weg == "/index.html":
            return True
        return os.path.splitext(weg)[1].lower() in (".js", ".html", ".webmanifest")
    def tuer_zu_ausliefern(self, weg):
        endung = os.path.splitext(weg)[1].lower()
        if weg.endswith("/sw.js"):
            roh, typ, code = TUER_ZU_SW.encode("utf-8"), "text/javascript; charset=utf-8", 200
        elif endung == ".js":
            roh, typ, code = TUER_ZU_JS.encode("utf-8"), "text/javascript; charset=utf-8", 200
        elif endung in ("", ".html") or weg.endswith("/"):
            roh, typ, code = TUER_ZU_SEITE.encode("utf-8"), "text/html; charset=utf-8", 200
        else:
            roh, typ, code = b"", "text/plain; charset=utf-8", 410
        self.send_response(code)
        self.send_header("Content-Type", typ)
        self.send_header("Content-Length", str(len(roh)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("Clear-Site-Data", '"storage", "cache"')
        self.schutz(typ)
        self.end_headers()
        self.wfile.write(roh)
        volumen_zaehlen(len(roh))

    def gelesen(self, maximal=None):

        try:
            laenge = int(self.headers.get("Content-Length") or 0)
        except ValueError:
            return None
        if laenge < 0 or laenge > (maximal or ANFRAGE_MAX):
            return None
        if laenge > GROSS_LESEN and not self.gross_halt:


            with _gross_platte_sperre:
                if _gross_platte["n"] + laenge > GROSS_PLATTE_MAX:
                    self.zu_voll = True
                    return None
                _gross_platte["n"] += laenge
            try:
                with tempfile.TemporaryFile() as f:
                    rest = laenge
                    while rest > 0:
                        stueck = self.rfile.read(min(262144, rest))
                        if not stueck:
                            break
                        f.write(stueck)
                        rest -= len(stueck)
                    self.koerper_gelesen = rest == 0
                    if rest:
                        return None
                    if not _gross_faeden.acquire(timeout=GROSS_WARTEN):
                        self.zu_voll = True
                        return None
                    self.gross_halt = True
                    f.seek(0)
                    daten = json.loads(f.read().decode("utf-8") or "{}")
            except Exception:
                return None
            finally:
                with _gross_platte_sperre:
                    _gross_platte["n"] -= laenge
            return daten if isinstance(daten, dict) else None
        try:
            roh = self.rfile.read(laenge)
            self.koerper_gelesen = len(roh) == laenge
            daten = json.loads(roh.decode("utf-8") or "{}")
        except Exception:
            return None
        return daten if isinstance(daten, dict) else None


    def do_HEAD(self):

        _vol_art_setzen(self.path, self.ueber_onion)
        if urlparse(self.path).path.startswith("/api/"):
            self.send_response(405); self.send_header("Allow", "GET, POST, OPTIONS"); self.send_header("Content-Length", "0"); self.end_headers()
            return
        self.nur_kopf = True
        try:
            self.do_GET()
        finally:
            self.nur_kopf = False
            if getattr(self, "echt_wfile", None) is not None:
                self.wfile, self.echt_wfile = self.echt_wfile, None

    def end_headers(self):
        super().end_headers()
        if getattr(self, "nur_kopf", False) and getattr(self, "echt_wfile", None) is None:
            self.echt_wfile, self.wfile = self.wfile, _OhneInhalt()

    def do_OPTIONS(self):

        self.send_response(204)
        self.cors()
        self.send_header("Content-Length", "0")
        self.end_headers()

    def wartung(self, weg):

        if not os.environ.get("WARTUNG", "").strip() or not weg.startswith("/api/"):
            return False
        self.antwort({"ok": False, "wartung": True, "fehler": "Wartung", "text": os.environ.get("WARTUNG_TEXT", "")[:120]}, 503)
        return True

    def do_GET(self):
        _vol_art_setzen(self.path, self.ueber_onion)
        vielleicht_aufraeumen()
        weg = urlparse(self.path).path
        if self.wartung(weg):
            return


        if weg in ("/shop", "/shop/"):
            self.send_response(302); self.send_header("Location", "/"); self.send_header("Content-Length", "0"); self.end_headers()
            return
        if weg == "/app.apk":
            ziel = "/homepage/app/"
            try:
                with open(os.path.join(WEB_ORDNER, "homepage", "app", "stand.json"), encoding="utf-8") as f:
                    s = json.load(f)
                if re.fullmatch(r"/homepage/app/[A-Za-z0-9._-]+\.apk", str(s.get("datei", ""))):
                    ziel = s["datei"]
            except Exception:
                pass
            if not self.ueber_onion and ziel.endswith(".apk"):
                ziel = APK_CODEHAUS + os.path.basename(ziel)
            self.send_response(302); self.send_header("Location", ziel); self.send_header("Cache-Control", "no-store")
            self.send_header("Content-Length", "0"); self.end_headers()
            return


        _wc = unquote(weg).lower()
        if _wc in ("/codec2026", "/codec2026/") or (_wc.startswith("/homepage/codec2026") and _wc.endswith(".html")):
            self.send_response(301); self.send_header("Location", "/homepage/index_en.html" if "_en" in _wc else "/")
            self.send_header("Content-Length", "0"); self.end_headers()
            return
        if weg == "/app":
            self.send_response(301); self.send_header("Location", "/app/"); self.send_header("Content-Length", "0"); self.end_headers()
            return

        if weg in ("/healthz", "/health", "/ping"):
            self.antwort({"ok": True})
            return

        if self.tuer_zu(weg):
            self.tuer_zu_ausliefern(weg)
            return
        if self.ueber_onion and alter_wurzel_weg(weg):
            self.send_response(404); self.send_header("Content-Length", "0"); self.end_headers()
            return

        if self.ueber_onion and not self.onion_tls and weg in ("/app/", "/app/index.html", "/index.html"):
            self.seite_ausliefern(ONION_APP_HINWEIS)
            return

        if weg == "/api/hallo":
            self.antwort({"ok": True, "dienst": "offkey", "version": 1, "push": push_stand["letzt"]})
            return
        if weg == "/api/siegel":
            try:
                with open(os.path.join(WEB_ORDNER, "siegel.txt"), encoding="utf-8") as f:
                    s = f.read(400000)
            except Exception:
                s = ""
            self.antwort({"ok": bool(s), "s": s}, 200 if s else 404)
            return
        if weg == "/api/nid":
            self.antwort({"ok": True, "bits": NID_BITS, "tag": heute()})
            return
        if weg == "/api/neu1":
            try:
                roh = tagescode.neu1_beleg()
            except Exception:
                roh = None
            if not roh:
                self.antwort({"ok": False, "fehler": "keiner"}, 404)
                return
            self.send_response(200)
            self.send_header("Content-Type", "application/octet-stream")
            self.send_header("Content-Length", str(len(roh)))
            self.send_header("Cache-Control", "no-store")
            self.cors()
            self.end_headers()
            self.wfile.write(roh)
            volumen_zaehlen(len(roh))
            return
        if weg == "/api/weg":
            self.antwort({"ok": True, "tor": True if self.ueber_onion else ueber_tor(self.absender_ip())})
            return

        if weg == "/api/push-schluessel":
            self.antwort({"ok": bool(push_oeffentlich), "schluessel": push_oeffentlich})
            return
        if weg.startswith("/api/tag/"):
            if not self.ip_waechter(weg):
                self.antwort({"ok": False, "fehler": "Zu viele Anfragen – bitte kurz warten."}, 429)
                return
            try:
                erg = tagescode.get(weg, {k: v[0] for k, v in parse_qs(urlparse(self.path).query).items()})
            except Exception as fehler:
                traceback.print_exc()
                self.antwort({"ok": False, "fehler": "Speicher nicht erreichbar"}, 500)
                return
            if erg:
                self.antwort(erg[1], erg[0])
            else:
                self.antwort({"ok": False, "fehler": "unbekannt"}, 404)
            return

        if weg.startswith("/api/"):
            abwehr("unbekannter weg %s" % abwehr_weg_grob())
            self.antwort({"ok": False, "fehler": "unbekannt"}, 404)
            return

        pfad = film_suchen(weg) or datei_suchen(weg)
        if (pfad and self.ueber_onion and os.path.basename(pfad).lower() == "index.html" and os.sep + "homepage" + os.sep in pfad
                and not getattr(self, "nur_kopf", False)):
            try:
                codec_besuch_zaehlen()
            except Exception:
                pass
        if pfad and os.path.basename(pfad).lower() in ("index.html", "technik.html") and os.sep + "homepage" + os.sep in pfad and not getattr(self, "nur_kopf", False):
            try:
                q = parse_qs(urlparse(self.path).query).get("q")
                if q:
                    kanal_besuch_zaehlen(q[0])
            except Exception:
                pass
        if pfad:
            self.datei_ausliefern(pfad)
            return

        if weg in ("", "/", "/index.html"):

            self.seite_ausliefern(PLATZHALTER)
            return

        abwehr("unbekannter weg %s" % abwehr_weg_grob())
        self.antwort({"ok": False, "fehler": "nicht gefunden"}, 404)

    def ip_waechter(self, weg):

        ip, jetzt = self.absender_ip(), time.time()
        if weg in WAECHTER_HOMEPAGE:
            schl = ip + "|hp|" + weg
            with waechter_sperre:
                l = [t for t in waechter.get(schl, []) if jetzt - t < 86400]
                tag_max, zehn_max = (WAECHTER_HP_ONION_TAG, WAECHTER_HP_ONION_10MIN) if ip == "onion" else (WAECHTER_HP_TAG, WAECHTER_HP_10MIN)
                if len(l) >= tag_max or sum(1 for t in l if jetzt - t < 600) >= zehn_max:
                    waechter[schl] = l
                    return False
                l.append(jetzt); waechter[schl] = l
            return True
        teuer = weg in WAECHTER_TEUER_WEGE
        schl, fenster, grenze = (ip + "|t|" + weg, 600, WAECHTER_TEUER) if teuer else (ip, 60, WAECHTER_MIN * onion_faktor(ip))
        if teuer and weg in WAECHTER_GRENZE_WEG: grenze = WAECHTER_GRENZE_WEG[weg]
        if teuer:
            grenze *= onion_faktor(ip)
        with waechter_sperre:
            l = [t for t in waechter.get(schl, []) if jetzt - t < fenster]
            if len(l) >= grenze:
                waechter[schl] = l
                return False
            l.append(jetzt); waechter[schl] = l
            if ip.startswith("onion"):
                while _onion_alle and jetzt - _onion_alle[0] >= 60:
                    _onion_alle.popleft()
                if len(_onion_alle) >= WAECHTER_MIN * ONION_GESAMT_FAKTOR and len(l) > ONION_LAUT:
                    return False
                _onion_alle.append(jetzt)
            if len(waechter) > 20000:
                for k in [k for k, v in waechter.items() if not v or jetzt - v[-1] >= 86400]: del waechter[k]
                if len(waechter) > 20000:
                    for k in list(waechter)[:5000]: del waechter[k]
        return True

    def do_POST(self):

        self.koerper_gelesen = False
        _vol_art_setzen(self.path, self.ueber_onion)
        self.gross_halt, self.zu_voll = False, False
        try:
            self.post_innen()
        finally:
            if self.gross_halt:
                self.gross_halt = False
                _gross_faeden.release()
            try:
                offen = int(self.headers.get("Content-Length") or 0) > 0
            except ValueError:
                offen = True
            if offen and not self.koerper_gelesen:
                self.close_connection = True

    def post_innen(self):
        vielleicht_aufraeumen()
        weg = urlparse(self.path).path
        if self.wartung(weg):
            return
        if not self.ip_waechter(weg):
            self.antwort({"ok": False, "fehler": "Zu viele Anfragen – bitte kurz warten."}, 429)
            return
        if pc_browser(self.headers):
            self.antwort({"ok": False, "fehler": "OFFK3Y gibt es nur fürs Handy."}, 403)
            return

        if not (self.headers.get("Content-Type") or "").lower().startswith("application/json"):
            self.antwort({"ok": False, "fehler": "ungueltige Daten"}, 415)
            return
        daten = self.gelesen(PAKET_ANFRAGE_MAX if weg in ("/api/tag/paket", "/api/tag/update") else None)
        if daten is None and self.zu_voll:
            self.antwort({"ok": False, "fehler": "Server ausgelastet – bitte gleich nochmal."}, 503)
            return
        if daten is None:
            self.antwort({"ok": False, "fehler": "ungueltige Daten"}, 400)
            return

        if weg.startswith("/api/tag/"):
            if isinstance(daten, dict) and weg.startswith("/api/tag/tresor/"):
                daten["_ch"] = (self.headers.get("Origin") or "").strip() in CODE_HAUS_HERKUNFT
            try:
                erg = tagescode.post(weg, daten)
            except Exception as fehler:
                traceback.print_exc()
                self.antwort({"ok": False, "fehler": "Speicher nicht erreichbar"}, 500)
                return
            if erg:
                self.antwort(erg[1], erg[0])
            else:
                self.antwort({"ok": False, "fehler": "unbekannt"}, 404)
            return


        if weg == "/api/medien/scheine":
            geheim, liste = daten.get("geheim"), daten.get("b")
            if not ist_geheim(geheim) or not isinstance(liste, list) or len(liste) != SCHEIN_STAPEL or not all(isinstance(x, str) and len(x) == 342 for x in liste):
                self.antwort({"ok": False, "fehler": "ungueltig"})
                return
            adr_s = adresse_aus_geheim(geheim)
            if not SCHEIN or adr_s not in bekannt:
                self.antwort({"ok": False, "fehler": "unbekannt"})
                return
            with sperre:
                if _schein_je["tag"] != heute():
                    _schein_je.update({"tag": heute(), "je": {}})
                z = _schein_je["je"].get(adr_s, 0) + len(liste)
                zu_viel = z > (SCHEIN_TAG_JUNG if ist_jung(adr_s) else SCHEIN_TAG)
                if not zu_viel:
                    _schein_je["je"][adr_s] = z
            if zu_viel:
                self.antwort({"ok": False, "fehler": "Zu viel auf einmal – bitte morgen nochmal"})
                return
            try:
                self.antwort({"ok": True, "s": scheine_unterschreiben(liste)})
            except Exception:
                self.antwort({"ok": False, "fehler": "ungueltig"})
            return
        if weg == "/api/medien/ablegen":
            schein = daten.get("schein")
            inhalt = daten.get("daten")
            if not isinstance(inhalt, str) or not inhalt or len(inhalt) > GROSS_MAX:
                self.antwort({"ok": False, "fehler": "ungueltig"})
                return
            if not schein_echt(schein):
                self.antwort({"ok": False, "fehler": "schein"})
                return
            try:
                rest = 2 * max(1, min(100, int(daten.get("n") or 1))) + 10
                stunden = max(1, min(AUFHEBEN_TAGE * 24, int(daten.get("stunden") or 24)))
            except Exception:
                self.antwort({"ok": False, "fehler": "ungueltig"})
                return


            marken = daten.get("t")
            if (not isinstance(marken, list) or not marken or len(marken) > MEDIEN_MARKEN_MAX
                    or not all(isinstance(x, str) and len(x) == 32 and IST_HEX.match(x) for x in marken)):
                self.antwort({"ok": False, "fehler": "ungueltig"})
                return
            marken = list(dict.fromkeys(marken))
            ip = self.absender_ip()
            with sperre:
                nun = time.time()
                liste = [e for e in fenster_ip.get(ip, []) if e[0] >= nun - 600]
                fenster_ip[ip] = liste
                if sum(e[1] for e in liste) + len(inhalt) > IP_ZEICHEN_10MIN * onion_faktor(ip):
                    self.antwort({"ok": False, "fehler": "Zu viel auf einmal – bitte kurz warten"})
                    return
                liste.append((nun, len(inhalt)))
            try:
                if not schein_einloesen(schein[0]):
                    self.antwort({"ok": False, "fehler": "schein"})
                    return
                mid = medien_ablegen(inhalt, rest, jetzt_ms() + stunden * 3600 * 1000, marken)
            except Exception:
                self.antwort({"ok": False, "fehler": "Speicher nicht erreichbar"}, 500)
                return
            if not mid:
                self.antwort({"ok": False, "fehler": "Server voll – bitte später nochmal"})
                return
            self.antwort({"ok": True, "id": mid})
            return
        if weg == "/api/medien/holen":
            mid = daten.get("id")
            marke = daten.get("t")
            if not isinstance(mid, str) or len(mid) != 32 or not IST_HEX.match(mid):
                self.antwort({"ok": False, "fehler": "ungueltig"})
                return
            if not (isinstance(marke, str) and len(marke) == 32 and IST_HEX.match(marke)):
                marke = None
            ip = self.absender_ip()
            with sperre:
                nun = time.time()
                liste = [e for e in holen_ip.get(ip, []) if e[0] >= nun - 600]
                holen_ip[ip] = liste
                if sum(e[1] for e in liste) > HOLEN_ZEICHEN_10MIN * onion_faktor(ip):
                    self.antwort({"ok": False, "fehler": "Zu viel auf einmal – bitte kurz warten"})
                    return
            try:
                inhalt = medien_holen(mid, marke)
            except Exception:
                self.antwort({"ok": False, "fehler": "Speicher nicht erreichbar"}, 500)
                return
            if inhalt:
                with sperre:
                    holen_ip.setdefault(ip, []).append((time.time(), len(inhalt)))
            self.antwort({"ok": True, "daten": inhalt} if inhalt else {"ok": False, "fehler": "weg"})
            return

        if weg == "/api/senden":
            an = daten.get("an")
            code = daten.get("code")

            kl = daten.get("k")
            pf_weg = kl is not None

            if not ist_adresse(an) or (pf_weg and not ist_adresse(kl)):
                self.antwort({"ok": False, "fehler": "Adresse ungueltig"})
                return
            per_klingel = pf_weg and ist_klingel(kl)
            try:
                zu = tagescode.kurier_gesperrt(an)
            except Exception:
                zu = False
            if zu:
                self.antwort({"ok": False, "fehler": "Dieser Kontakt ist zur Zeit gesperrt."})
                return
            if not isinstance(code, str) or not code:
                self.antwort({"ok": False, "fehler": "Kein Code"})
                return
            gross = len(code) > CODE_MAX
            if len(code) > GROSS_MAX:
                self.antwort({"ok": False, "fehler": "Code zu lang"})
                return


            sendung = daten.get("n")
            sendung = (an, sendung) if isinstance(sendung, str) and IST_HEX.match(sendung) and len(sendung) == 16 else None
            if sendung and sendung_schon_da(sendung):
                self.antwort({"ok": True})
                return

            ip = self.absender_ip()
            try:
                with sperre:
                    bek = pf_bekannt(an) if pf_weg else None
                    grund = einwurf_erlaubt(ip, an, len(code), bek)
                    if grund:
                        self.antwort({"ok": False, "fehler": grund})
                        return
                    if anzahl(an) >= FACH_MAX:
                        self.antwort({"ok": False, "fehler": "Briefkasten voll"})
                        return
                    if gross and anzahl_gross(an) >= GROSS_FACH:
                        self.antwort({"ok": False, "fehler": "Briefkasten voll"})
                        return
                    pid = einlegen(an, code, daten.get("kurz") is True)
                    einwurf_zaehlen(ip, an, len(code), bek, pid, daten.get("kurz") is True)
            except Exception:
                self.antwort({"ok": False, "fehler": "Speicher nicht erreichbar"}, 500)
                return

            if sendung:
                sendung_merken(sendung)
            geweckt = (0, False)
            if pf_weg:
                geweckt = klingel_wecken(kl, an, daten.get("still") is not True and daten.get("leise") is not True)
            if daten.get("still") is not True:


                ziel = None if pf_weg else an
                if per_klingel:
                    klingel_push(kl, geweckt[0], geweckt[1], daten.get("leise") is True)
                if ziel:
                    push_anstossen(ziel, daten.get("leise") is True)

            self.antwort({"ok": True})
            return


        if weg == "/api/klingel/warten":
            g, q = daten.get("s"), daten.get("q")
            if not ist_geheim(g) or not (q is None or (type(q) is int and 0 <= q < 1 << 62)):
                self.antwort({"ok": False, "fehler": "ungueltig"}, 400)
                return
            self.antwort(klingel_warten(adresse_aus_geheim(g), q))
            return


        if weg in ("/api/klingel/an", "/api/klingel/aus"):
            g = daten.get("s")
            if not ist_geheim(g):
                self.antwort({"ok": False, "fehler": "ungueltig"}, 400)
                return
            k = adresse_aus_geheim(g)
            try:
                if weg == "/api/klingel/an":
                    abo = daten.get("abo")
                    if not push_vapid or not ist_abo(abo):
                        self.antwort({"ok": False, "fehler": "Push nicht moeglich"})
                        return
                    if not klingel_merken(k, abo):
                        self.antwort({"ok": False, "fehler": "voll"})
                        return
                else:
                    klingel_vergessen(k)
            except Exception:
                self.antwort({"ok": False, "fehler": "Speicher nicht erreichbar"}, 500)
                return
            self.antwort({"ok": True})
            return


        if weg in ("/api/push-an", "/api/push-aus"):
            geheim = daten.get("geheim")
            if not ist_geheim(geheim):
                self.antwort({"ok": False, "fehler": "Geheimnis ungueltig"})
                return
            adresse = adresse_aus_geheim(geheim)
            try:
                if weg == "/api/push-an":
                    abo = daten.get("abo")
                    if not push_vapid or not ist_abo(abo):
                        self.antwort({"ok": False, "fehler": "Push nicht moeglich"})
                        return
                    if not push_adresse_erlaubt(adresse):
                        self.antwort({"ok": True, "still": True})
                        return
                    push_merken(adresse, abo)
                    with sperre:
                        if bekannt_darf(adresse, self.absender_ip()):
                            bekannt_merken(adresse)
                else:
                    ep = daten.get("endpoint")
                    if isinstance(ep, str):
                        push_vergessen(ep, adresse)
            except Exception:
                self.antwort({"ok": False, "fehler": "Speicher nicht erreichbar"}, 500)
                return
            self.antwort({"ok": True})
            return


        if weg == "/api/brief/binden":
            geheim = daten.get("geheim")
            if not ist_geheim(geheim) or not re.fullmatch(r"[0-9a-f]{16}", str(daten.get("i") or "")):
                self.antwort({"ok": False, "fehler": "ungueltig"}, 400)
                return
            self.antwort(brief_binden(adresse_aus_geheim(geheim), str(daten.get("i")), str(daten.get("p") or ""), str(daten.get("s") or ""), str(daten.get("m") or "")))
            return
        if weg == "/api/nid":
            try:
                tag = int(daten.get("t"))
            except (TypeError, ValueError):
                tag = -1
            self.antwort(nid_ausgeben(str(daten.get("n") or ""), tag, str(daten.get("p") or "")))
            return
        if weg == "/api/postfach/zahl":


            ids = daten.get("ids")
            if not isinstance(ids, list) or not ids or len(ids) > PF_STAPEL_MAX or not all(ist_adresse(x) for x in ids):
                self.antwort({"ok": False, "fehler": "ungueltig"}, 400)
                return
            ids = list(dict.fromkeys(ids))
            try:
                with sperre:


                    pf_anmelden(self.absender_ip(), ids, time.time())
                    n = sum(anzahl(f) for f in ids if fach_hat_post(f))
            except Exception:
                self.antwort({"ok": False, "fehler": "Speicher nicht erreichbar"}, 500)
                return
            self.antwort({"ok": True, "n": int(n)})
            return
        if weg == "/api/postfach/holen":


            liste = daten.get("s")
            if not isinstance(liste, list) or not liste or len(liste) > PF_STAPEL_MAX or not all(ist_geheim(x) for x in liste):
                self.antwort({"ok": False, "fehler": "ungueltig"}, 400)
                return
            ids = list(dict.fromkeys(adresse_aus_geheim(x) for x in liste))
            raus, mehr, summe = {}, False, 0
            quitt = daten.get("q") == 1
            try:
                with sperre:
                    pf_anmelden(self.absender_ip(), ids, time.time())
                    for f in ids:
                        if not fach_hat_post(f):
                            continue
                        if summe and summe + zeichen(f) > ABHOLEN_ZEICHEN:
                            mehr = True
                            continue
                        p = lesen(f) if quitt else abholen(f)
                        if p:
                            raus[f] = p
                            summe += sum(len(e["code"]) for e in p)
                        if (anzahl(f) > len(p)) if quitt else fach_hat_post(f):
                            mehr = True
            except Exception:
                self.antwort({"ok": False, "fehler": "Speicher nicht erreichbar"}, 500)
                return
            self.antwort({"ok": True, "f": raus, "mehr": mehr, "jetzt": int(time.time() * 1000)})
            return
        if weg == "/api/quittung":


            liste = daten.get("g")
            if (not isinstance(liste, list) or not liste or len(liste) > PF_STAPEL_MAX or not all(
                    isinstance(x, list) and len(x) == 2 and ist_geheim(x[0]) and isinstance(x[1], list) and 0 < len(x[1]) <= ABHOLEN_MAX
                    and all(type(i) is int and 0 < i < 2 ** 63 for i in x[1]) for x in liste)):
                self.antwort({"ok": False, "fehler": "ungueltig"}, 400)
                return
            try:
                with sperre:
                    n = sum(quittieren(adresse_aus_geheim(g), ids) for g, ids in liste)
            except Exception:
                self.antwort({"ok": False, "fehler": "Speicher nicht erreichbar"}, 500)
                return
            self.antwort({"ok": True, "n": n})
            return
        if weg == "/api/abholen":
            geheim = daten.get("geheim")
            if not ist_geheim(geheim):
                self.antwort({"ok": False, "fehler": "Geheimnis ungueltig"})
                return
            adresse = adresse_aus_geheim(geheim)
            try:
                weg = tagescode.kurier_weg_fuer(adresse)
            except Exception:
                weg = None
            if weg:
                try:
                    with sperre:
                        abholen(adresse)
                except Exception:
                    pass
                self.antwort({"ok": True, "post": [], "loeschen": weg})
                return
            try:
                zu = tagescode.kurier_gesperrt(adresse)
            except Exception:
                zu = False
            if zu:
                try:
                    with sperre:
                        bekannt_merken(adresse)
                except Exception:
                    pass


                try:
                    beleg = tagescode.sperr_belege()
                except Exception:
                    beleg = {}
                self.antwort(dict(beleg, ok=True, post=[], gesperrt=True))
                return
            try:
                zu = tagescode.anteil_gesperrt(adresse)
            except Exception:
                zu = True
            if zu:
                self.antwort({"ok": False, "zu": True, "fehler": tagescode.CODEHAUS_TEXT})
                return
            try:
                with sperre:
                    post = lesen(adresse) if daten.get("q") == 1 else abholen(adresse)
                    ab = self.absender_ip()
                    if (post and bekannt_darf_post(adresse, ab)) or bekannt_darf(adresse, ab):
                        bekannt_merken(adresse)
                    unbek = adresse not in bekannt
            except Exception:
                self.antwort({"ok": False, "fehler": "Speicher nicht erreichbar"}, 500)
                return


            antw = {"ok": True, "post": post, "jetzt": int(time.time() * 1000)}
            if unbek:
                antw["neu_melden"] = True
            self.antwort(antw)
            return

        abwehr("unbekannter weg %s" % abwehr_weg_grob())
        self.antwort({"ok": False, "fehler": "unbekannt"}, 404)

    def log_message(self, *_):
        pass

def eigene_adresse():
    import socket
    try:
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        s.connect(("8.8.8.8", 80))
        ip = s.getsockname()[0]
        s.close()
        return ip
    except Exception:
        return "127.0.0.1"


ONION_PORT = 8091
ONION_TLS_PORT = 8092
ONION_NID = re.compile(r"^[0-9a-f]{32}$")


ONION_NID_SIG = re.compile(r"^([0-9a-f]{32})\.([0-9a-f]{32})$")
NID_BITS = 20
NID_JE_MIN = 60


_NID_ROH = os.environ.get("NID_GEHEIM") or ""
if not _NID_ROH.strip():
    print("  WARNUNG: NID_GEHEIM fehlt - App-Nummern gelten nur bis zum naechsten Neustart.", flush=True)
_nid_geheim = hashlib.sha256(b"OFFK3Y nid v1|" + (_NID_ROH or secrets.token_hex(32)).encode()).digest()
_nid_ausgabe, _nid_sperre = [], threading.Lock()
def nid_unterschrift(nid):
    return hmac.new(_nid_geheim, b"nid|" + nid.encode(), hashlib.sha256).hexdigest()[:32]


def nid_aus_cookie(w):

    m = ONION_NID_SIG.match(w or "")
    if m and hmac.compare_digest(m.group(2), nid_unterschrift(m.group(1))):
        return m.group(1)
    return None


def nid_aufgabe_ok(nid, tag, p):
    if not ONION_NID.match(nid or "") or tag not in (heute(), heute() - 1) or not re.fullmatch(r"[0-9]{1,12}", p or ""):
        return False
    h = hashlib.sha256(("OFFK3Y-NID|%s|%d|%s" % (nid, tag, p)).encode()).digest()
    return int.from_bytes(h, "big") >> (256 - NID_BITS) == 0


def nid_ausgeben(nid, tag, p):
    if not nid_aufgabe_ok(nid, tag, p):
        return {"ok": False, "fehler": "Aufgabe falsch", "bits": NID_BITS, "tag": heute()}
    jetzt = time.time()
    with _nid_sperre:
        _nid_ausgabe[:] = [t for t in _nid_ausgabe if jetzt - t < 60]
        if len(_nid_ausgabe) >= NID_JE_MIN:
            return {"ok": False, "warte": 30}
        _nid_ausgabe.append(jetzt)
    return {"ok": True, "s": nid_unterschrift(nid)}
ONION_GESAMT_FAKTOR = int(os.environ.get("ONION_GESAMT_FAKTOR", "30"))
_onion_alle = collections.deque()
ONION_ZERT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "onion_tls", "server_2.pem")


def onion_tls_schluessel(schluessel):
    from cryptography.hazmat.primitives import hashes
    from cryptography.hazmat.primitives.asymmetric import ec
    from cryptography.hazmat.primitives.kdf.hkdf import HKDF
    n = 0xFFFFFFFF00000000FFFFFFFFFFFFFFFFBCE6FAADA7179E84F3B9CAC2FC632551
    roh = HKDF(algorithm=hashes.SHA256(), length=48, salt=None, info=b"OFFK3Y onion TLS v1").derive(schluessel)
    return ec.derive_private_key(int.from_bytes(roh, "big") % (n - 1) + 1, ec.SECP256R1())

def onion_tls_kontext(schluessel):
    import ssl
    from cryptography import x509
    from cryptography.hazmat.primitives import serialization
    k = onion_tls_schluessel(schluessel)
    ordner_tls, zert_pfad, host = os.path.dirname(ONION_ZERT), None, ""
    for name in sorted(os.listdir(ordner_tls)):
        if not name.endswith(".pem") or name == "onion_ca.pem":
            continue
        with open(os.path.join(ordner_tls, name), "rb") as f:
            z = x509.load_pem_x509_certificate(f.read())
        if z.public_key().public_numbers() == k.public_key().public_numbers():
            zert_pfad = os.path.join(ordner_tls, name)
            host = z.extensions.get_extension_for_class(x509.SubjectAlternativeName).value.get_values_for_type(x509.DNSName)[0]
            break
    if not zert_pfad:
        raise ValueError("kein Zertifikat in onion_tls/ passt zum Onion-Schluessel")
    ordner = tempfile.mkdtemp(prefix="offkey_tls_")
    pfad = os.path.join(ordner, "k.pem")
    fd = os.open(pfad, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    with os.fdopen(fd, "wb") as f:
        f.write(k.private_bytes(serialization.Encoding.PEM, serialization.PrivateFormat.PKCS8, serialization.NoEncryption()))
    try:
        ktx = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
        ktx.minimum_version = ssl.TLSVersion.TLSv1_2
        ktx.load_cert_chain(zert_pfad, pfad)
    finally:
        os.remove(pfad)
        os.rmdir(ordner)
    return ktx, host


ONION_VARIABLEN = ("ONION_SCHLUESSEL_2",)

def onion_schluessel_liste():

    aus = []
    for n in ONION_VARIABLEN:
        roh = os.environ.get(n, "").strip()
        if not roh:
            continue
        try:
            sl = base64.b64decode(roh)
            if len(sl) != 64:
                raise ValueError("Laenge %d statt 64" % len(sl))
            aus.append((n, sl))
        except Exception as e:
            print("  Onion: %s unbrauchbar (%s)" % (n, type(e).__name__), flush=True)
    return aus


FAEDEN_MAX = max(20, _umg_zahl("FAEDEN_MAX", 500))
FAEDEN_WARTEN = 3


class BegrenzterServer(ThreadingHTTPServer):
    def __init__(self, *a, **k):
        self._faeden = threading.BoundedSemaphore(FAEDEN_MAX)
        super().__init__(*a, **k)

    def process_request(self, request, client_address):
        if not self._faeden.acquire(timeout=FAEDEN_WARTEN):
            abwehr("faeden voll verbindung abgewiesen")
            self.shutdown_request(request)
            return
        try:
            super().process_request(request, client_address)
        except Exception:
            self._faeden.release()
            raise

    def process_request_thread(self, request, client_address):
        try:
            super().process_request_thread(request, client_address)
        finally:
            self._faeden.release()


class TlsThreadingServer(BegrenzterServer):

    TLS_FRIST = 20

    def __init__(self, adresse, handler, ktx):
        self.ktx = ktx
        super().__init__(adresse, handler)

    def finish_request(self, request, client_address):
        request.settimeout(self.TLS_FRIST)
        try:
            tls = self.ktx.wrap_socket(request, server_side=True)
        except (OSError, ValueError):
            return
        try:
            self.RequestHandlerClass(tls, client_address, self)
        finally:
            try:
                tls.shutdown(socket.SHUT_WR)
            except OSError:
                pass
            tls.close()


TOR_PAKET = ("https://dist.torproject.org/torbrowser/16.0.4/tor-expert-bundle-linux-x86_64-16.0.4.tar.gz",
             "https://archive.torproject.org/tor-package-archive/torbrowser/16.0.4/tor-expert-bundle-linux-x86_64-16.0.4.tar.gz")
TOR_PAKET_SHA256 = "a5ac5838df392c793e98170ff86b4de01d85e9ac11a6471e5c8b6b60c83fc6c7"
onion_stand = {"adresse": "", "laeuft": False, "meldung": "aus"}


def tor_programm(basis):
    eigen = os.environ.get("TOR_PROGRAMM", "").strip() if not NUTZT_DB else ""
    if eigen:
        return eigen
    ziel = os.path.join(basis, "tor", "tor")
    if os.path.isfile(ziel):
        return ziel
    paket = os.path.join(basis, "paket.tar.gz")
    for url in TOR_PAKET:
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "offkey"}), timeout=120) as a, open(paket, "wb") as f:
                while True:
                    stueck = a.read(1 << 20)
                    if not stueck:
                        break
                    f.write(stueck)
            with open(paket, "rb") as f:
                if hashlib.sha256(f.read()).hexdigest() == TOR_PAKET_SHA256:
                    break
            print("  Onion: Tor-Paket hat die falsche Pruefsumme (%s)" % url, flush=True)
        except Exception as e:
            print("  Onion: Tor-Paket nicht geladen (%s): %s" % (url, type(e).__name__), flush=True)
    else:
        raise RuntimeError("kein gueltiges Tor-Paket")
    with tarfile.open(paket) as t:
        teile = [m for m in t.getmembers() if m.name.startswith("tor/") and "pluggable_transports" not in m.name]
        try:
            t.extractall(basis, members=teile, filter="data")
        except TypeError:
            t.extractall(basis, members=teile)
    os.remove(paket)
    os.chmod(ziel, 0o700)
    return ziel


def onion_starten():

    liste = onion_schluessel_liste()
    if not liste:
        onion_stand["meldung"] = "Schluessel unbrauchbar"
        print("  Onion AUS: kein brauchbarer Onion-Schluessel", flush=True)
        return
    basis = os.path.join(tempfile.gettempdir(), "offkey_tor")
    daten = os.path.join(basis, "daten")
    dienste = [(os.path.join(basis, "dienst" if i == 0 else "dienst%d" % (i + 1)), sl) for i, (_, sl) in enumerate(liste)]
    while True:
        try:
            for d in [basis, daten] + [d for d, _ in dienste]:
                os.makedirs(d, mode=0o700, exist_ok=True)
                os.chmod(d, 0o700)
            for dienst, schluessel in dienste:
                for alt in ("hostname", "hs_ed25519_public_key"):
                    if os.path.exists(os.path.join(dienst, alt)):
                        os.remove(os.path.join(dienst, alt))
                with open(os.path.join(dienst, "hs_ed25519_secret_key"), "wb") as f:
                    f.write(b"== ed25519v1-secret: type0 ==\x00\x00\x00" + schluessel)
                os.chmod(os.path.join(dienst, "hs_ed25519_secret_key"), 0o600)
            programm = tor_programm(basis)
            torrc = os.path.join(basis, "torrc")
            with open(torrc, "w", encoding="utf-8") as f:
                f.write("DataDirectory %s\nSocksPort 0\nAvoidDiskWrites 1\nLog notice stdout\n" % daten)


                for dienst, _ in dienste:
                    f.write("HiddenServiceDir %s\nHiddenServicePort 80 127.0.0.1:%d\n"
                            "HiddenServicePoWDefensesEnabled 1\n"


                            "HiddenServiceMaxStreams 20\nHiddenServiceMaxStreamsCloseCircuit 1\n" % (dienst, ONION_PORT))
                    if onion_stand.get("tls"):
                        f.write("HiddenServicePort 443 127.0.0.1:%d\n" % ONION_TLS_PORT)
            umgebung = dict(os.environ, LD_LIBRARY_PATH=os.path.dirname(programm))
            for n in ONION_VARIABLEN:
                umgebung.pop(n, None)
            prozess = subprocess.Popen([programm, "-f", torrc], stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
                                       env=umgebung, text=True, errors="replace")
            onion_stand["meldung"] = "startet"
            for zeile in prozess.stdout:
                if "Bootstrapped 100%" in zeile:
                    adressen = []
                    for dienst, _ in dienste:
                        try:
                            with open(os.path.join(dienst, "hostname"), encoding="ascii") as f:
                                adressen.append(f.read().strip())
                        except OSError:
                            pass
                    if adressen:
                        onion_stand["adresse"] = adressen[-1]
                    onion_stand["adressen"] = adressen
                    onion_stand["laeuft"] = True
                    onion_stand["meldung"] = "laeuft"
                    for a in adressen:
                        print("  Onion LAEUFT: http://%s" % a, flush=True)
                elif "[warn]" in zeile or "[err]" in zeile:
                    print("  Tor: " + zeile.strip()[-200:], flush=True)
            prozess.wait()
            print("  Onion: Tor beendet (Code %s) - neuer Start in 60 s" % prozess.returncode, flush=True)
        except Exception as e:
            print("  Onion: Fehler %s: %s - neuer Start in 60 s" % (type(e).__name__, e), flush=True)
        onion_stand["laeuft"] = False
        onion_stand["meldung"] = "neustart"
        time.sleep(60)


_TUER_OFFEN_HOST = re.compile(r"^(localhost|127\.\d+\.\d+\.\d+|\[::1\])(:\d+)?$")
def alter_wurzel_weg(weg):

    for _ in range(3):
        w2 = unquote(weg)
        if w2 == weg:
            break
        weg = w2
    if weg.startswith(("/app/", "/homepage/", "/lib/", "/api/", "/.well-known/")):
        return False
    return os.path.splitext(weg)[1].lower() in (".js", ".html", ".css", ".webmanifest")


TUER_ZU_SW = """self.addEventListener("install", function () { self.skipWaiting(); });
self.addEventListener("activate", function (e) {
  e.waitUntil(caches.keys().then(function (k) { return Promise.all(k.map(function (n) { return caches.delete(n); })); })
    .then(function () { return self.registration.unregister(); })
    .then(function () { return self.clients.matchAll({ type: "window" }); })
    .then(function (l) { l.forEach(function (c) { try { c.navigate(c.url); } catch (x) {} }); })
    .catch(function () {}));
});
self.addEventListener("fetch", function () {});
"""
TUER_ZU_JS = """(function () {
  if (window.OFFK3Y_TUER_ZU) return; window.OFFK3Y_TUER_ZU = true;
  try { localStorage.clear(); } catch (x) {}
  try { sessionStorage.clear(); } catch (x) {}
  try { if (window.indexedDB && indexedDB.databases) indexedDB.databases().then(function (l) { (l || []).forEach(function (d) { try { if (d && d.name) indexedDB.deleteDatabase(d.name); } catch (x) {} }); }); } catch (x) {}
  try { ["bvk_ton", "bvk_schluessel"].forEach(function (n) { indexedDB.deleteDatabase(n); }); } catch (x) {}
  try { if (window.caches) caches.keys().then(function (k) { k.forEach(function (n) { caches.delete(n); }); }); } catch (x) {}
  try { if (navigator.serviceWorker) navigator.serviceWorker.getRegistrations().then(function (l) { l.forEach(function (r) { r.unregister(); }); }); } catch (x) {}
  if (!/[?&]zu=1/.test(location.search)) setTimeout(function () { try { location.replace("/app/?zu=1"); } catch (x) {} }, 1500);
})();
"""
TUER_ZU_SEITE = """<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>OFFK3Y</title><style>
body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#000;color:#cfe9f5;
font:16px/1.5 system-ui,-apple-system,"Segoe UI",sans-serif;padding:24px;box-sizing:border-box}
main{max-width:440px;text-align:center}h1{font-size:20px;color:#9fe6ff;font-weight:400;margin:0 0 12px}p{margin:0 0 18px}
a{display:inline-block;padding:12px 26px;border:1px solid #3cc4f5;border-radius:999px;color:#9fe6ff;text-decoration:none}
.en{margin-top:28px;padding-top:16px;border-top:1px solid #1b2a3a;font-size:14px;color:#8496a8}
</style></head><body><main>
<h1>Dieser Zugang ist geschlossen</h1>
<p>OFFK3Y l&auml;uft im Browser nur noch aus dem gepr&uuml;ften Code-Haus &ndash; das Programm ist dort vom Offline-Rechner unterschrieben.
Bitte dort neu einrichten. Android: die OFFK3Y-App von offk3y.de laden.</p>
<p><a href="https://offk3y.github.io/app/" rel="noopener">offk3y.github.io/app</a></p>
<p class="en">This entrance is closed. In the browser, OFFK3Y now only runs from the verified Code House (offk3y.github.io/app) &ndash;
its program is signed by the offline computer. Android: download the OFFK3Y app from offk3y.de.</p>
</main></body></html>"""


ONION_APP_HINWEIS = """<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>OFFK3Y</title><style>
body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#02050a;color:#c9d6e3;
font:16px/1.6 system-ui,-apple-system,"Segoe UI",sans-serif}
main{max-width:560px;padding:32px 22px}h1{font-weight:300;letter-spacing:.18em;color:#eaf4ff;font-size:22px;margin:0 0 22px}
p{margin:0 0 16px}b{color:#eaf4ff;font-weight:500}a{color:#9fd3ff}.en{margin-top:30px;padding-top:18px;border-top:1px solid #1b2a3a;
font-size:14px;color:#8496a8}
</style></head><body><main>
<h1>OFFK3Y &middot; TOR</h1>
<p>Die App installierst du <b>nicht hier</b>: Der Tor Browser kann keine Apps auf den Startbildschirm legen und l&ouml;scht beim
Schlie&szlig;en alles &ndash; auch deine Schl&uuml;ssel.</p>
<p><b>Android:</b> Unsere eigene <b>OFFK3Y-App</b> hat Tor eingebaut (getarnt als &bdquo;Notizen&ldquo;) &ndash;
<a href="/app.apk">hier laden</a>. Danach die Datei &ouml;ffnen, &bdquo;Unbekannte Apps&ldquo; f&uuml;r diesen Browser zulassen und installieren.
Die ganze Anleitung steht auf der Startseite unter &bdquo;Installieren&ldquo;.</p>
<p><b>iPhone:</b> Orbot laden und auf Start tippen &ndash; dann in Safari <b>offk3y.de/app</b> &ouml;ffnen und zum Home-Bildschirm hinzuf&uuml;gen.
Orbot: <a href="https://apps.apple.com/app/orbot/id1609461599">App Store</a></p>
<p><a href="/">Zur Startseite</a></p>
<p class="en">Please don&rsquo;t install the app here: Tor Browser cannot add apps to the home screen and erases everything &ndash;
including your keys &ndash; when closed. Android: get our OFFK3Y app with built-in Tor <a href="/app.apk">here</a>.
iPhone: use Orbot and open <b>offk3y.de/app</b> in Safari.</p>
</main></body></html>"""


WACH_ABSTAND = 600

def wachhalten(adresse):
    ziel = adresse.rstrip("/") + "/api/hallo"
    while True:
        time.sleep(WACH_ABSTAND)
        try:
            with urllib.request.urlopen(ziel, timeout=30) as antwort:
                antwort.read(64)
        except Exception:
            pass

if __name__ == "__main__":
    if NUTZT_DB:
        try:
            db_vorbereiten()
        except ModuleNotFoundError:
            print("", flush=True)
            print("  Der Datenbank-Treiber fehlt.", flush=True)
            print("  Beim Hoster loest das die requirements.txt.", flush=True)
            print("  Von Hand:  pip install \"psycopg[binary]\"", flush=True)
            print("", flush=True)
            raise SystemExit(1)
        except Exception as e:
            print("", flush=True)
            print("  DATENBANK NICHT ERREICHBAR.", flush=True)
            print("  Pruefe DATABASE_URL (Tippfehler? Passwort? sslmode=require?).", flush=True)
            print("  Meldung: %s" % e, flush=True)
            print("", flush=True)
            raise SystemExit(1)
    try:
        neuanfang_einmal()
    except Exception as e:
        print("  NEUANFANG-Aufraeumen nicht moeglich: %s" % type(e).__name__, flush=True)
    bekannte_laden()
    print("  Bekannte Faecher: %d" % len(bekannt), flush=True)
    verzeichnis_laden()
    print("  Faecher mit Post: %d" % len(verzeichnis), flush=True)
    try:
        klingel_laden()
        print("  Klingeln: %d" % len(klingel_ram), flush=True)
    except Exception as e:
        print("  Klingel-Tabelle nicht geladen: %s" % e, flush=True)


    tag_ok = False
    try:
        tagescode.bekannt_fn = lambda a: a in bekannt
        tagescode.steckbrief_fn = steckbrief_merken
        tagescode.init(db_verbindung if NUTZT_DB else None)
        tag_ok = True
    except Exception as e:
        print("  Tagescode-Start fehlgeschlagen: %s" % e, flush=True)
    try:
        if tagescode.ruhe_fehler():
            raise RuntimeError("RUHE-FEHLER: " + tagescode.ruhe_fehler())
        push_vorbereiten()
    except Exception as e:
        push_vapid = None
        print("  PUSH AUS - VAPID-Schluessel nicht nutzbar: %s (es wird KEIN neuer erzeugt)" % e, flush=True)
    try:
        if not tag_ok:
            raise RuntimeError("Tagescode nicht gestartet")
        tagescode.push_fn = push_anstossen
        tagescode.kuriere_fn = kuriere_mit_tag
        tagescode.kuriere_seit_fn = kuriere_seit
        tagescode.fahrt_fn = fahrtenschreiber_bericht
        tagescode.faecher_weg_fn = faecher_entfernen
        tagescode.neuanfang_fn = neuanfang_kurier_tabellen
        tagescode.neuanfang_neue_fn = neuanfang_neue
        tagescode.volumen_arten_fn = volumen_arten_abgeben
        tagescode.volumen_fn = volumen_abgeben
        tagescode.codehaus_waechter()
        tagescode.pruefer_starten()
        print("  Push: %s" % ("bereit" if push_vapid else "aus (pywebpush fehlt)"), flush=True)
    except Exception as e:
        print("  Push aus: %s" % e, flush=True)

    if NUTZT_DB:
        def _putzer():
            while True:
                time.sleep(VERBINDUNG_RUHE)
                vorrat_putzen()
        threading.Thread(target=_putzer, daemon=True).start()
        if NUTZT_DB:
            threading.Thread(target=tagescode.selbstpruefung_beobachten, daemon=True).start()
    threading.Thread(target=abwehr_schleife, daemon=True).start()

    try:


        bind = os.environ.get("KURIER_BIND") or ("127.0.0.1" if NUTZT_DB else "0.0.0.0")
        srv = BegrenzterServer((bind, PORT), Server)
    except OSError as e:
        print("", flush=True)
        print("  START FEHLGESCHLAGEN: Port %d ist schon belegt." % PORT, flush=True)
        print("  Laeuft der Kurier vielleicht schon in einem anderen Fenster?", flush=True)
        print("  (%s)" % e, flush=True)
        print("", flush=True)
        raise SystemExit(1)

    print("", flush=True)
    print("  ============================================", flush=True)
    print("   OFFKEY LAEUFT", flush=True)
    print("  ============================================", flush=True)
    print("", flush=True)
    print("   Port           : %d" % PORT, flush=True)
    print("   Dieser Rechner : http://localhost:%d" % PORT, flush=True)
    print("   Alle anderen   : http://%s:%d" % (eigene_adresse(), PORT), flush=True)
    print("", flush=True)
    if NUTZT_DB:
        print("   Speicher: Postgres-Datenbank (dauerhaft)", flush=True)
    else:
        print("   Speicher: Arbeitsspeicher (NUR ZUM TESTEN - beim Beenden weg)", flush=True)
    if os.path.isdir(WEB_ORDNER):
        print("   Seiten  : %s" % WEB_ORDNER, flush=True)
    else:
        print("   Seiten  : kein Ordner 'web' - es kommt die Platzhalterseite", flush=True)
    print("", flush=True)
    print("   Tagescode : Werkstatt-Siegel %s" % (tagescode._siegel()[1] or "fehlt"), flush=True)
    print("   Dieser Briefkasten kann nichts entschluesseln.", flush=True)
    print("   Beenden mit Strg + C", flush=True)
    print("", flush=True)

    if onion_schluessel_liste():
        class OnionServer(Server):
            ueber_onion = True


            protocol_version = "HTTP/1.1"
        try:
            onion_srv = BegrenzterServer(("127.0.0.1", ONION_PORT), OnionServer)
            threading.Thread(target=onion_srv.serve_forever, daemon=True).start()
            try:
                class OnionTlsServer(Server):
                    ueber_onion = True
                    onion_tls = True
                    protocol_version = "HTTP/1.1"
                    timeout = 45
                kontexte = []
                for n, sl in onion_schluessel_liste():
                    try:
                        kontexte.append(onion_tls_kontext(sl))
                    except Exception as e:
                        print("   Onion-App : %s ohne HTTPS (%s: %s)" % (n, type(e).__name__, e), flush=True)
                if not kontexte:
                    raise ValueError("kein Onion-Zertifikat passt")
                ktx = kontexte[0][0]
                if len(kontexte) > 1:
                    nach_name = {h: k for k, h in kontexte}

                    def _sni(sock, name, _ktx):
                        if name in nach_name:
                            sock.context = nach_name[name]
                    for k, _ in kontexte:
                        k.sni_callback = _sni
                tls_srv = TlsThreadingServer(("127.0.0.1", ONION_TLS_PORT), OnionTlsServer, ktx)
                threading.Thread(target=tls_srv.serve_forever, daemon=True).start()
                onion_stand["tls"] = True
                print("   Onion-App : HTTPS-Eingang 127.0.0.1:%d (Onion-Port 443)" % ONION_TLS_PORT, flush=True)
            except Exception as e:
                print("   Onion-App AUS: %s: %s" % (type(e).__name__, e), flush=True)
            threading.Thread(target=onion_starten, daemon=True).start()
            print("   Onion     : Tor startet im Hintergrund (Eingang 127.0.0.1:%d)" % ONION_PORT, flush=True)
        except OSError as e:
            print("   Onion AUS : Port %d belegt (%s)" % (ONION_PORT, e), flush=True)
        print("", flush=True)

    aussen = os.environ.get("RENDER_EXTERNAL_URL", "").strip()
    if aussen:
        threading.Thread(target=wachhalten, args=(aussen,), daemon=True).start()
        print("   Wachhalter: alle %d Minuten Selbstbesuch ueber %s" % (WACH_ABSTAND // 60, aussen), flush=True)
        print("", flush=True)

    def _beenden(sig, rahmen):
        try:
            codec_besuche_wegschreiben()
        except Exception:
            pass
        try:
            kanal_besuche_wegschreiben()
        except Exception:
            pass
        os._exit(0)
    try:
        import signal
        signal.signal(signal.SIGTERM, _beenden)
    except Exception:
        pass
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        print("", flush=True)
        print("  Kurier beendet.", flush=True)
    finally:
        srv.server_close()
