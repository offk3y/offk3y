import datetime
import hashlib
import hmac
import re
import json
import os
import threading
import time
import urllib.request

import tag_krypto as K

TAG_MS = 86400000
TAG_VERSATZ_MS = 0

RESERVIERT_TEXT = "Dieses OFFK3Y-Gerät ist für ein anderes OFFK3Y reserviert. Verbinden geht nur mit dem OFFK3Y des Käufers."

NEU_LADEN_TEXT = "Bitte OFFK3Y neu laden (neue Version) und nochmal verbinden."
PAKET_MAX = 8 * 1024 * 1024
SIEGEL_ENV = os.environ.get("WERKSTATT_SIEGEL", "").strip()

_sperre = threading.RLock()
_db = None
RAM = {"heute": 0, "umschlaege": {}, "register": {}, "bindungen": {}, "einst": {}}
ereignisse = []

def init(db_verbindung=None):
    global _db
    _db = db_verbindung
    if _db:
        with _db() as c:
            c.execute("CREATE TABLE IF NOT EXISTS tag_einst (k text PRIMARY KEY, v text NOT NULL)")
            c.execute("CREATE TABLE IF NOT EXISTS tag_register (gid text PRIMARY KEY, sig text NOT NULL)")
            c.execute("CREATE TABLE IF NOT EXISTS tag_bindung (gid text PRIMARY KEY, adr text, nr bigint NOT NULL,"
                      " gesperrt boolean NOT NULL DEFAULT false, freigabe bigint NOT NULL DEFAULT 0)")
            c.execute("CREATE TABLE IF NOT EXISTS tag_umschlag (gid text PRIMARY KEY, tag integer NOT NULL, u text NOT NULL)")
            c.commit()
    try:
        _hinweise_aufraeumen()
    except Exception as e:
        _log("Hinweise aufraeumen nicht moeglich (%s)" % type(e).__name__)


    try:
        ruhe_start()
    except Exception as e:
        _ruhe_fehler_setzen("Start-Pruefung nicht moeglich (%s)" % type(e).__name__)

    for schritt in (_tresore_umstellen, _kurier_pub_aufraeumen, _weg_liste_entfernen):
        try:
            schritt()
        except Exception as e:
            _log("%s nicht moeglich (%s)" % (schritt.__name__, type(e).__name__))
            print("  %s nicht moeglich: %s" % (schritt.__name__, e), flush=True)


def _weg_liste_entfernen():
    if _einst("kurier_weg_liste"):
        _einst("kurier_weg_liste", "")
        _log("Alte Loeschliste kurier_weg_liste geleert")
        print("  A-neu-3: alte Loeschliste kurier_weg_liste geleert", flush=True)


def _hinweise_aufraeumen():

    H = _json_einst("hinweise")
    if not H:
        return
    weg = 0
    for adr in list(H):
        neu = []
        for h in H.get(adr) or []:
            if isinstance(h, dict) and h.get("a") == "kunde" and not h.get("k"):
                weg += 1
                continue
            if isinstance(h, dict) and h.get("a") == "wn":
                try:
                    blk = K.von_b64u(str(h.get("b") or ""))
                    art, ziel = blk[0], blk[1:17].hex()
                    passt = ((art == 1 and ziel == adr) or (art == 3 and ziel[:8] == str(adr)[:8])
                             or (art == 2 and ((_bindung_get(ziel[:16]) or {}).get("adr") == adr)))
                except Exception:
                    passt = False
                if not passt:
                    weg += 1
                    continue
            neu.append(h)
        if neu:
            H[adr] = neu
        else:
            H.pop(adr, None)
    if weg:
        _einst("hinweise", json.dumps(H))
        _log("Hinweise aufgeraeumt: %d alte Werkstatt-Nachrichten entfernt" % weg)


def _log(text):
    ereignisse.append(time.strftime("%d.%m. %H:%M:%S") + "  " + text)
    del ereignisse[:-40]


def heute():
    return (int(time.time() * 1000) - TAG_VERSATZ_MS) // TAG_MS


_EINST_MERK = {}
_EINST_SPERRE = threading.Lock()
_EINST_MERK_MAX = 8000000


def _einst(k, v=None):

    if _db:
        if v is None:
            if k in _EINST_MERK:
                return _EINST_MERK[k]
            with _EINST_SPERRE:
                if k in _EINST_MERK:
                    return _EINST_MERK[k]
                with _db() as c:
                    z = c.execute("SELECT v FROM tag_einst WHERE k = %s", (k,)).fetchone()
                w = z[0] if z else None
                if w is None or len(w) <= _EINST_MERK_MAX:
                    _EINST_MERK[k] = w
                return w
        with _EINST_SPERRE:
            with _db() as c:
                c.execute("INSERT INTO tag_einst (k, v) VALUES (%s, %s) ON CONFLICT (k) DO UPDATE SET v = EXCLUDED.v", (k, v))
                c.commit()
            if len(v) <= _EINST_MERK_MAX:
                _EINST_MERK[k] = v
            else:
                _EINST_MERK.pop(k, None)
        return v
    if v is None:
        return RAM["einst"].get(k)
    RAM["einst"][k] = v
    return v


_RUHE_ENV = os.environ.get("RUHE_GEHEIM", "").strip()
def _ableiten(etikett, wert):
    return hashlib.sha256(etikett + wert.encode()).digest() if wert else None
_RUHE_NEU = bool(_RUHE_ENV)
_RUHE = _ableiten(b"OFFK3Y ruhe v2|", _RUHE_ENV) if _RUHE_NEU else None
_RUHE_VOR = "R2:"
_RUHE_FEHLER = {"t": ""}
RUHE_MARKE = "ruhe_umzug"
RUHE_PRUEF = "ruhe_pruef"
RUHE_FEHLER_TEXT = "Server-Wartung: der Server-Schlüssel stimmt gerade nicht. Bitte später nochmal – es wurde KEIN Versuch gezählt."
_RUHE_GEWARNT = set()


def ruhe_fehler():

    return _RUHE_FEHLER["t"]
def _ruhe_pruefwert(schl):
    return hmac.new(schl, b"OFFK3Y ruhe-pruef|pruef", hashlib.sha256).hexdigest()[:32] if schl else ""


def _ruhe_schluessel(name, ruhe=None):
    r, n = ruhe or _RUHE, str(name).encode("utf-8")
    return (hmac.new(r, b"enc|" + n, hashlib.sha256).digest(), hmac.new(r, b"mac|" + n, hashlib.sha256).digest())


def _ruhe_strom(k_enc, nonce, n):
    return b"".join(hmac.new(k_enc, b"strom|" + nonce + i.to_bytes(4, "big"), hashlib.sha256).digest() for i in range((n + 31) // 32))[:n]


def _ruhe_zu_mit(name, klar, ruhe, vor):
    k_enc, k_mac = _ruhe_schluessel(name, ruhe)
    nonce, roh = os.urandom(16), str(klar).encode("utf-8")
    ct = bytes(x ^ y for x, y in zip(roh, _ruhe_strom(k_enc, nonce, len(roh))))
    return vor + K.b64u(nonce + ct + hmac.new(k_mac, vor[:2].encode() + b"|" + nonce + ct, hashlib.sha256).digest()[:16])


def _ruhe_auf_mit(name, w, ruhe, vor):
    b = K.von_b64u(w[3:])
    if len(b) < 32:
        raise RuntimeError("%s verschlossen, aber beschaedigt" % name)
    k_enc, k_mac = _ruhe_schluessel(name, ruhe)
    nonce, ct, mac = b[:16], b[16:-16], b[-16:]
    if not hmac.compare_digest(hmac.new(k_mac, vor[:2].encode() + b"|" + nonce + ct, hashlib.sha256).digest()[:16], mac):
        raise RuntimeError("%s laesst sich nicht oeffnen (RUHE_GEHEIM geaendert?)" % name)
    return bytes(x ^ y for x, y in zip(ct, _ruhe_strom(k_enc, nonce, len(ct)))).decode("utf-8")


def ruhe_zu(name, klar):

    if _RUHE_FEHLER["t"]:
        raise RuntimeError("RUHE-FEHLER: %s wird nicht verschlossen (%s)" % (name, _RUHE_FEHLER["t"]))
    if not _RUHE:
        return klar
    return _ruhe_zu_mit(name, klar, _RUHE, _RUHE_VOR)


def ruhe_auf(name, wert):

    w = str(wert or "")
    if w.startswith("R2:"):
        if not _RUHE_NEU:
            raise RuntimeError("%s ist mit RUHE_GEHEIM verschlossen, aber RUHE_GEHEIM fehlt" % name)
        return _ruhe_auf_mit(name, w, _RUHE, "R2:")
    if not w.startswith("R1:"):
        return w
    raise RuntimeError("%s liegt noch unter dem alten Schluessel (R1, ONION_SCHLUESSEL) - der gibt es nicht mehr" % name)


def ruhe_umstellen_noetig(wert):

    return bool(_RUHE) and not _RUHE_FEHLER["t"] and bool(wert) and not str(wert).startswith(("R1:", "R2:"))

def ruhe_warnen(name):
    if not _RUHE and name not in _RUHE_GEWARNT:
        _RUHE_GEWARNT.add(name)
        print("  WARNUNG: RUHE_GEHEIM fehlt - %s liegt im Klartext in der Datenbank (A16)" % name, flush=True)


def _ruhe_fehler_setzen(grund):
    _RUHE_FEHLER["t"] = str(grund)[:200]
    _log("RUHE-FEHLER: %s" % _RUHE_FEHLER["t"])
    print("  RUHE-FEHLER (R-S1): %s - Tresor/Kurz-Code antworten 503, nichts wird gezaehlt oder neu erzeugt" % _RUHE_FEHLER["t"], flush=True)
    try:
        hinweis_admin("rot", "Server-Schlüssel stimmt nicht", "RUHE-FEHLER: %s. Kurz-Code/Tresor sind gesperrt (nichts wird gezählt). "
                      "In Render RUHE_GEHEIM prüfen (alten Wert wieder eintragen)." % _RUHE_FEHLER["t"], "ruhe-fehler-%d" % heute())
    except Exception:
        pass


def _vapid_lesen():

    if not _db:
        return None
    with _db() as c:
        if not c.execute("SELECT to_regclass('einstellung')").fetchone()[0]:
            return None
        z = c.execute("SELECT wert FROM einstellung WHERE name = 'vapid'").fetchone()
    return z[0] if z else None


def _vapid_schreiben(wert):
    with _db() as c:
        c.execute("UPDATE einstellung SET wert = %s WHERE name = 'vapid'", (wert,))
        c.commit()

def ruhe_start():

    try:
        gesp = json.loads(_einst(RUHE_PRUEF) or "{}")
    except ValueError:
        gesp = {}
    gesp = gesp if isinstance(gesp, dict) else {}
    marke = _einst(RUHE_MARKE) or ""
    pw_neu = _ruhe_pruefwert(_RUHE if _RUHE_NEU else None)
    if not _RUHE_NEU:
        if marke or gesp.get("p"):
            return _ruhe_fehler_setzen("RUHE_GEHEIM fehlt, es gibt aber schon einen Pruefwert/Umzug (%s)" % (marke or gesp.get("q")))
        return None
    if (marke or gesp.get("p")) and (gesp.get("q") != "RUHE_GEHEIM" or not hmac.compare_digest(str(gesp.get("p") or ""), pw_neu)):
        return _ruhe_fehler_setzen("RUHE_GEHEIM passt nicht zum gespeicherten Pruefwert")
    if marke:
        _tr_pfeffer_alt_laden()
        return None


    try:
        alt = [n for n in ("srv_d", "brief_schein_d") if str(_einst(n) or "").startswith("R1:")]
        if str(_vapid_lesen() or "").startswith("R1:"):
            alt.append("vapid")
        alt_tr = any(isinstance(e, dict) and (any(str(e.get(k) or "")[:1] in ("p", "q") for k in ("a", "w", "n"))
                                              or any(str(e.get(k) or "").startswith("P1:") for k in ("s", "np"))) for e in _tresore().values())
    except Exception as e:
        return _ruhe_fehler_setzen("Start-Pruefung nicht moeglich: %s" % e)
    if alt or alt_tr:
        return _ruhe_fehler_setzen("Werte unter dem alten ONION_SCHLUESSEL gefunden (%s) - nicht mehr zu oeffnen" % ", ".join(alt or ["Tresore"]))
    _einst(RUHE_PRUEF, json.dumps({"q": "RUHE_GEHEIM", "p": pw_neu}))
    _einst(RUHE_MARKE, str(heute()))
    _log("R-S1: RUHE_GEHEIM eingerichtet (neue Datenbank)")
    return None
def _tr_pfeffer_alt_laden():

    w = _einst("tr_pfeffer_alt") or ""
    if not w:
        return
    try:
        _TR_PF_ALT["k"] = bytes.fromhex(_ruhe_auf_mit("tr_pfeffer_alt", w, _RUHE, "R2:"))
    except Exception as e:
        _ruhe_fehler_setzen("alter Pfeffer-Wert nicht zu oeffnen: %s" % e)


def _ruhe_einst(name, erzeugen):

    if _RUHE_FEHLER["t"]:
        raise RuntimeError("RUHE-FEHLER: %s nicht verfuegbar (%s)" % (name, _RUHE_FEHLER["t"]))
    with _sperre:
        w = _einst(name)
        if not w:
            klar = erzeugen()
            _einst(name, ruhe_zu(name, klar))
            ruhe_warnen(name)
            return klar
        klar = ruhe_auf(name, w)
        if ruhe_umstellen_noetig(w):
            neu = ruhe_zu(name, klar)
            if ruhe_auf(name, neu) == klar:
                _einst(name, neu)
                _log("%s jetzt verschlossen abgelegt (A16)" % name)
                print("  A16: %s in der Datenbank jetzt verschlossen" % name, flush=True)
        ruhe_warnen(name)
        return klar


def _register_get(gid):
    if _db:
        with _db() as c:
            z = c.execute("SELECT sig FROM tag_register WHERE gid = %s", (gid,)).fetchone()
            return z[0] if z else None
    return RAM["register"].get(gid)

def _register_setzen(eintraege):

    if not eintraege:
        return 0
    if _db:
        with _db() as c:
            vorher = {z[0] for z in c.execute("SELECT gid FROM tag_register WHERE gid = ANY(%s)", (list(eintraege),)).fetchall()}
            with c.cursor() as z:
                z.executemany("INSERT INTO tag_register (gid, sig) VALUES (%s, %s) ON CONFLICT (gid) DO UPDATE SET sig = EXCLUDED.sig",
                              list(eintraege.items()))
            c.commit()
            return len(eintraege) - len(vorher)
    neue = sum(1 for g in eintraege if g not in RAM["register"])
    RAM["register"].update(eintraege)
    return neue


def _bindung_get(gid):
    if _db:
        with _db() as c:
            z = c.execute("SELECT adr, nr, gesperrt, freigabe FROM tag_bindung WHERE gid = %s", (gid,)).fetchone()
            return {"adr": z[0], "nr": z[1], "gesperrt": z[2], "freigabe": z[3]} if z else None
    b = RAM["bindungen"].get(gid)
    return dict(b) if b else None


_ABG = {"tag": 0, "heute": set(), "neu": set(), "zuletzt": 0.0}
_GEHOLT = {}
ABG_SAMMELN_S = 600


def _abgeholt_abgeben():
    if _ABG["neu"]:
        _rueck_ev(["abg", _ABG["tag"] or heute(), "".join(sorted(_ABG["neu"]))])
        _ABG["neu"] = set()
    _ABG["zuletzt"] = time.time()


def _abgeholt_merken(gid):
    h = heute()
    if _ABG["tag"] != h:
        _ABG["tag"], _ABG["heute"] = h, set()
    if gid not in _ABG["heute"]:
        _ABG["heute"].add(gid); _ABG["neu"].add(gid[:16])
        if len(_ABG["neu"]) >= 200 or time.time() - _ABG["zuletzt"] > ABG_SAMMELN_S:
            _abgeholt_abgeben()

def _bindung_setzen(gid, b, beweis=""):
    try:
        alt = (_bindung_get(gid) or {}).get("adr")
        if (alt or None) != (b.get("adr") or None):


            _rueck_ev(["bind", gid, (b.get("adr") or "")[:8], heute()] + ([beweis] if beweis else []))
            if b.get("adr") and b.get("adr") == _einst("admin_adr"):
                _rueck_ev(["srvadmin", gid, heute()])
    except Exception:
        pass
    if _db:
        with _db() as c:
            c.execute("INSERT INTO tag_bindung (gid, adr, nr, gesperrt, freigabe) VALUES (%s, %s, %s, %s, %s)"
                      " ON CONFLICT (gid) DO UPDATE SET adr = EXCLUDED.adr, nr = EXCLUDED.nr, gesperrt = EXCLUDED.gesperrt, freigabe = EXCLUDED.freigabe",
                      (gid, b.get("adr"), int(b["nr"]), bool(b.get("gesperrt")), int(b.get("freigabe") or 0)))
            c.commit()
        return
    RAM["bindungen"][gid] = dict(b)

def _gids_von(adr):
    if _db:
        with _db() as c:
            return [z[0] for z in c.execute("SELECT gid FROM tag_bindung WHERE adr = %s", (adr,)).fetchall()]
    return [g for g, b in RAM["bindungen"].items() if b.get("adr") == adr]


def _umschlag_get(gid):

    if _db:
        with _db() as c:
            z = c.execute("SELECT tag, u FROM tag_umschlag WHERE gid = %s", (gid,)).fetchone()
            return (z[0], z[1]) if z else None
    if gid in RAM["umschlaege"]:
        return RAM["heute"], RAM["umschlaege"][gid]
    return None


def _umschlaege_ersetzen(tag, eintraege):
    if _db:
        with _db() as c:
            c.execute("DELETE FROM tag_umschlag")
            with c.cursor() as z:
                z.executemany("INSERT INTO tag_umschlag (gid, tag, u) VALUES (%s, %s, %s)", [(g, tag, u) for g, u in eintraege.items()])
            c.commit()
        return
    RAM["heute"] = tag
    RAM["umschlaege"] = dict(eintraege)


def _umschlaege_alle():

    if _db:
        with _db() as c:
            return {z[0]: (z[1], z[2]) for z in c.execute("SELECT gid, tag, u FROM tag_umschlag").fetchall()}
    return {g: (RAM["heute"], u) for g, u in RAM["umschlaege"].items()}


TDVA_MAX = 4 + 2 + 4 * 300 + 2 + 4 * 300 + 64

def _verlorene():

    if _db:
        with _db() as c:
            return [z[0] for z in c.execute("SELECT gid FROM tag_bindung WHERE gesperrt").fetchall()]
    return [g for g, b in RAM["bindungen"].items() if b.get("gesperrt")]


_ABGELAUFEN = {"t": 0.0, "liste": []}


def _abgelaufene():

    jetzt, h0 = time.time(), heute()
    if jetzt - _ABGELAUFEN["t"] < 600 and _ABGELAUFEN.get("tag") == h0:
        return _ABGELAUFEN["liste"]
    verloren, aus = set(_verlorene()), []
    for g in set(_json_einst("lizenz")) | set(_laufzeiten()):
        try:
            ende, _akt = _ende(g)
            if ende is not None and int(ende) < h0 and g not in verloren:
                aus.append(g)
        except (TypeError, ValueError, KeyError):
            continue
    _ABGELAUFEN["t"], _ABGELAUFEN["liste"], _ABGELAUFEN["tag"] = jetzt, sorted(aus), h0
    return _ABGELAUFEN["liste"]


def _schluesselwechsel_melden(tag, vorher, nachher, tneu=""):

    gewechselt = 0
    for gid, u in nachher.items():
        alt = vorher.get(gid)

        g = _GEHOLT.get(gid)
        if not ((alt and int(alt[0]) == int(tag) and alt[1] != u) or (g and int(g[0]) == int(tag) and g[1] != u)):
            continue
        b = _bindung_get(gid)
        if not b or not b.get("adr") or b.get("gesperrt"):
            continue
        gewechselt += 1
        _hinweis(b["adr"], "bv", "rot", "Neuer Tagescode", "Aus Sicherheitsgründen gibt es heute einen neuen Tagescode. Tippe hier unten auf „Tagescode zeigen“ und scanne ihn mit dem OFFK3Y-Gerät.",
                 "wechsel-%s-%d-%s" % (gid, tag, hashlib.sha256(u.encode()).hexdigest()[:8]), laut=False, extra={"k": "tagneu", "b": tneu})
    if gewechselt:
        hinweis_admin("info", "Tagesschlüssel gewechselt", "Alle verbundenen Kuriere wurden gebeten, den neuen Tagescode zu scannen.", "wechsel-admin-%d-%d" % (tag, int(time.time()) // 600), laut=False)
        _log("Tagesschluessel gewechselt: %d Kuriere benachrichtigt" % gewechselt)


def _paket_tag(tag_u):

    try:
        return max(int(tag_u or 0), int(_einst("paket_tag") or 0), int(_gesehen().get("tag") or 0))
    except Exception:
        return int(tag_u or 0)

def _zaehlen():
    if _db:
        with _db() as c:
            u = c.execute("SELECT count(*), max(tag) FROM tag_umschlag").fetchone()
            r = c.execute("SELECT count(*) FROM tag_register").fetchone()[0]
            b = c.execute("SELECT count(*) FROM tag_bindung WHERE adr IS NOT NULL").fetchone()[0]
            return (u[1] or 0), u[0], r, b
    return RAM["heute"], len(RAM["umschlaege"]), len(RAM["register"]), sum(1 for b in RAM["bindungen"].values() if b.get("adr"))


def _siegel():

    if SIEGEL_ENV:
        return SIEGEL_ENV, "env"
    s = _einst("siegel")
    return (s, "gepinnt") if s else (None, None)


def _vorrat_entpacken(roh):
    n, p, teile = int.from_bytes(roh[4:8], "big"), 8, []
    for _ in range(min(n, 400)):
        ln = int.from_bytes(roh[p:p + 4], "big")
        teile.append(roh[p + 4:p + 4 + ln]); p += 4 + ln
    if p != len(roh) or not teile:
        raise ValueError("Vorrat beschaedigt")
    return teile

def _vorrat_aktivieren():

    h = heute()
    v = _json_einst("vorrat")
    if not v:
        return False
    neu = {t: x for t, x in v.items() if int(t) > h}
    heute_v = v.get(str(h))
    if heute_v and _WACHE.get("vorrat") != h:
        if _zaehlen()[0] != h:
            _umschlaege_ersetzen(h, heute_v)
            _log("Vorrat: Tag %d aus dem Vorrat genommen (%d Umschlaege, noch %d Tage)" % (h, len(heute_v), len(neu)))
        _WACHE["vorrat"] = h
    if len(neu) != len(v):
        _einst("vorrat", json.dumps(neu))
    return bool(heute_v)


def _gesehen():
    try:
        g = json.loads(_einst("pakete_gesehen") or "{}")
        return g if isinstance(g, dict) else {}
    except ValueError:
        return {}


KSIEGEL_ANFRAGE_PRUEF = "0154204450711424c207292ab4df479c0ba95814a432330ee0051cdf99de2df3"
KSIEGEL_INHALT_MAX = 60000
WAECHTER_ALARM_PRUEF = "f54b5cfe80236a46251c90a53944cd2777ac85566aea53e660ec1f3c377a5d09"


NEU1_BLOCK_NAMEN = ("NEU1", "ONEU")
NEU1_LEER_TAGE = 10
neuanfang_fn = None


neuanfang_neue_fn = None


NEU1_ADR_SCHLUESSEL = ("hinweise", "kurier_pub", "kurier_ausweise", "problem_offen", "tresore", "kurier_weg")
NEU1_GERAET_SCHLUESSEL = ("lizenz", "aktivierung", "laufzeiten", "notaus", "notaus_gemeldet", "geraete_ausweise", "reserviert",
                          "res_nummer", "vorrat", "weiter")
def neu1_lesen(blk):
    b = bytes(blk or b"")
    if len(b) < 10:
        return None
    z, n = int.from_bytes(b[:8], "big"), int.from_bytes(b[8:10], "big")
    if len(b) not in (10 + 16 * n, 10 + 16 * n + 64):
        return None
    return z, [b[10 + 16 * i:26 + 16 * i].hex() for i in range(n)], len(b) == 10 + 16 * n + 64
def neu1_beleg():
    w = _einst("neu1_beleg")
    try:
        return K.von_b64u(w) if w else None
    except Exception:
        return None


def _neu1_aus_paket(bl_w):
    neu = None
    for name in NEU1_BLOCK_NAMEN:
        for blk in bl_w.get(name) or []:
            r = neu1_lesen(blk)
            if r and (neu is None or r[0] > neu[0][0]):
                neu = (r, bytes(blk))
    if neu is None:
        return
    (zaehler, adressen, unterschrieben), roh = neu
    if unterschrieben and roh != neu1_beleg():
        alt = neu1_lesen(neu1_beleg() or b"")
        if not alt or zaehler >= alt[0]:
            _einst("neu1_beleg", K.b64u(roh))
    if zaehler <= int(_einst("neu1_stand") or 0):
        return
    t0, neue = None, set()
    if neuanfang_neue_fn:
        try:
            t0, neue = neuanfang_neue_fn()
        except Exception as e:
            _log("NEU1 verschoben: Neukunden-Liste nicht lesbar (%s)" % type(e).__name__)
            print("  NEU1 verschoben: Neukunden-Liste nicht lesbar (%s)" % e, flush=True)
            return


    _einst("neu1_stand", str(zaehler))
    _neu1_anwenden(set(adressen), t0, neue)


def _neu1_anwenden(B, t0=None, neue=None):

    zahl = {}
    B = set(B) | set(neue or ())
    t0_s = t0 * 86400 if t0 else None
    zahl["neukunden"] = len(neue or ())
    with _sperre:
        if _db:
            with _db() as c:
                for t in ("tag_register", "tag_bindung", "tag_umschlag"):
                    zahl[t] = c.execute("DELETE FROM %s" % t).rowcount
                c.commit()
        else:
            for t, k in (("tag_register", "register"), ("tag_bindung", "bindungen"), ("tag_umschlag", "umschlaege")):
                zahl[t] = len(RAM[k]); RAM[k] = {}
        _GEHOLT.clear()
        _ABG.update({"tag": 0, "heute": set(), "neu": set()})
        _ABGELAUFEN["t"] = 0.0
        hex32 = re.compile(r"[0-9a-f]{32}")

        def setzen(k, neu, alt):
            if neu != alt:
                _einst(k, json.dumps(neu))
                zahl[k] = (len(alt) - len(neu)) if hasattr(alt, "__len__") else 1

        for k in NEU1_ADR_SCHLUESSEL:
            alt = _json_einst(k)
            neu_k = {a: v for a, v in alt.items() if a in B}
            if t0_s and k == "tresore":
                neu_k.update({a: v for a, v in alt.items() if a not in B and isinstance(v, dict) and int(v.get("t") or 0) >= t0_s})
            if t0_s and k == "hinweise":
                for a, l in alt.items():
                    if a not in B and isinstance(l, list):
                        jung = [h for h in l if isinstance(h, dict) and int(h.get("t") or 0) >= t0_s * 1000]
                        if jung:
                            neu_k[a] = jung
            setzen(k, neu_k, alt)
        alt = _json_einst("anklopf")
        setzen("anklopf", {h: a for h, a in alt.items() if a in B}, alt)
        alt = _json_einst("anm_zahl")
        setzen("anm_zahl", {k: v for k, v in alt.items() if any(x in B for x in hex32.findall(str(k)))}, alt)
        pre8 = {a[:8] for a in B}
        alt = _json_einst("kurier_sperre")
        setzen("kurier_sperre", {k: v for k, v in alt.items()
                                 if (k.startswith("a:") and k[2:] in B) or (k.startswith("k:") and k[2:10] in pre8)}, alt)
        _SPERRE["t"] = 0
        alt = _json_einst_liste("zu_admin")

        def za_ok(x):
            try:
                z = str(json.loads(x.get("b") or "{}").get("ziel") or "").lower()
            except ValueError:
                return False
            return z.startswith("k:") and z[2:] in B
        setzen("zu_admin", [x for x in alt if za_ok(x)], alt)
        alt = _json_einst_liste("admin_probleme")
        setzen("admin_probleme", [x for x in alt if str(x.get("adr") or "") in B], alt)
        alt = _json_einst("nachr_ziel")
        nz = {k: v for k, v in alt.items() if v in B}
        setzen("nachr_ziel", nz, alt)
        alt = _json_einst("nachr_status")
        setzen("nachr_status", {k: v for k, v in alt.items() if k in nz}, alt)
        alt = _json_einst("hinweis_keys")
        setzen("hinweis_keys", {k: v for k, v in alt.items() if all(x in B for x in hex32.findall(str(k)))}, alt)
        H, alt = _json_einst("hinweise"), _json_einst("kn_inhalt")
        gebraucht = {h.get("ci") for l in H.values() for h in (l or []) if isinstance(h, dict) and h.get("ci")}
        setzen("kn_inhalt", {k: v for k, v in alt.items() if k in gebraucht}, alt)
        alt = _json_einst("schluesselbriefe")
        setzen("schluesselbriefe", {k: e for k, e in alt.items() if not (isinstance(e, dict) and e.get("a")) or str(e.get("a")) in B}, alt)
        if (_einst("admin_adr") or "") and _einst("admin_adr") not in B:
            _einst("admin_adr", ""); zahl["admin_adr"] = 1
        for k in NEU1_GERAET_SCHLUESSEL:
            if _einst(k) not in (None, "", "{}", "[]"):
                zahl[k] = len(_json_einst(k)) if k != "laufzeiten" else 1
                _einst(k, "{}")
        for k in ("admin_snap", "kur_stand"):
            if _einst(k):
                _einst(k, "")
    if neuanfang_fn:
        try:
            zahl.update(neuanfang_fn(B, heute() - NEU1_LEER_TAGE) or {})
        except Exception as e:
            _log("NEU1 Kurier-Tabellen: %s" % type(e).__name__)
    text = ", ".join("%s %s" % (k, v) for k, v in sorted(zahl.items()))
    _log("NEU1 angewandt (%d Kuriere bleiben): %s" % (len(B), text))
    print("  NEU1 angewandt (%d Kuriere bleiben): %s" % (len(B), text), flush=True)


def sperr_belege():

    return {"zu_b": _einst("kzu_block") or "",
            "zu_a": [{"b": x.get("b", ""), "s": x.get("s", "")} for x in _json_einst_liste("zu_admin")[-100:]]}


def paket_annehmen(roh, _im_vorrat=False):

    if bytes(roh[:4]) == b"TDV1":
        try:
            teile = _vorrat_entpacken(bytes(roh))
        except Exception as e:
            _log("Vorrat ABGELEHNT (%s)" % e)
            return {"ok": False, "fehler": "Paket abgelehnt."}
        r = paket_annehmen(teile[0], _im_vorrat=True)
        if not r.get("ok"):
            return r
        with _sperre:
            ws_pub = K.von_b64u(_siegel()[0])
            v = {}
            g = _gesehen(); g["v"] = [hashlib.sha256(bytes(t)).hexdigest()[:32] for t in teile[1:]][-400:]
            _einst("pakete_gesehen", json.dumps(g))
            for t in teile[1:]:
                try:
                    a = K.paket_lesen(t, ws_pub, mit_alles=True)
                except Exception as e:
                    _log("Vorrat-Tag ABGELEHNT (%s)" % e)
                    continue
                if a["tag"] > heute():
                    v[str(a["tag"])] = {g.hex(): K.b64u(u) for g, u in a["umschlaege"].items()}
            if not v:
                r["vorrat_tage"] = 0; r["vorrat_bis"] = ""
                return r
            _einst("vorrat", json.dumps(v))
            _log("Vorrat angenommen: %d Zukunftstage%s" % (len(v), (" bis Tag %s" % max(v, key=int)) if v else ""))
        r["vorrat_tage"] = len(v)
        r["vorrat_bis"] = _datum(int(max(v, key=int))) if v else ""
        return r
    with _sperre:
        ws_b64, quelle = _siegel()
        if not ws_b64:
            return {"ok": False, "fehler": "Der Server kennt das Werkstatt-Siegel nicht - WERKSTATT_SIEGEL in Render setzen."}
        try:
            ws_pub = K.von_b64u(ws_b64)
            K.pub_lesen(ws_pub)
            alles = K.paket_lesen(roh, ws_pub, mit_alles=True)
            tag, umschlaege, register, freigaben, lizenzen = (alles["tag"], alles["umschlaege"], alles["register"],
                                                              alles["freigaben"], alles["lizenzen"])
        except Exception as e:
            _log("Paket ABGELEHNT (%s)" % e)
            hinweis_admin("rot", "Tagespaket abgelehnt", "Grund: %s. Wenn das nicht von dir kam, einfach ignorieren." % e, "paket-ab-%d-%s" % (heute(), hashlib.sha256(str(e).encode()).hexdigest()[:6]))
            return {"ok": False, "fehler": "Paket abgelehnt."}
        if tag != heute():
            _log("Paket fuer Tag %d abgelehnt (heute ist %d)" % (tag, heute()))
            return {"ok": False, "fehler": "Das Paket ist fuer Tag %d, heute ist Tag %d (Uhr der Werkstatt pruefen)." % (tag, heute())}
        fa, g = hashlib.sha256(bytes(roh)).hexdigest()[:32], _gesehen()
        if not _im_vorrat and fa in g.get("v", []):
            _log("Vorrat-Teil als Tagespaket abgelehnt")
            return {"ok": False, "fehler": "Paket abgelehnt: ein Vorrat-Teil ist kein Tagespaket."}
        if g.get("tag") == tag and fa in g.get("h", []):
            _log("Paket schon angenommen - nichts geaendert")
            return {"ok": True, "tag": tag, "umschlaege": 0, "neue_register": 0, "freigaben": 0, "siegel": quelle, "schon_da": True}
        bl_w = alles.get("bloecke") or {}


        aend = next((int.from_bytes(x, "big") for x in reversed(bl_w.get("AEND") or []) if len(x) == 8), None)
        am = _json_einst("paket_aend")
        if aend is None and int(am.get("tag") or -1) == tag:


            _log("Paket abgelehnt: ohne Aenderungszaehler (AEND), heute kam schon eines mit")
            return {"ok": False, "fehler": "Paket abgelehnt: ohne Änderungszähler (heute schon ein Paket mit Zähler angenommen)."}
        if aend is None:
            _log("Paket ohne Aenderungszaehler (AEND) angenommen - alter Medion?")
            print("  W-7: Tagespaket ohne AEND angenommen (alter Medion)", flush=True)
        else:
            if int(am.get("tag") or -1) == tag and aend <= int(am.get("a") or -1):
                _log("Paket abgelehnt: Aenderungszaehler %d nicht neuer als %d" % (aend, int(am.get("a") or -1)))
                return {"ok": False, "fehler": "Paket abgelehnt: älter als das schon angenommene (Änderungszähler)."}
            _einst("paket_aend", json.dumps({"tag": tag, "a": aend}))
        g["h"] = (g.get("h", []) if g.get("tag") == tag else []) + [fa]; g["tag"] = tag
        _einst("pakete_gesehen", json.dumps(g))
        try:
            _neu1_aus_paket(bl_w)
        except Exception as e:
            _log("NEU1 nicht angewandt (%s)" % type(e).__name__)
            print("  NEU1 nicht angewandt: %s" % e, flush=True)
        neue = _register_setzen({g.hex(): K.b64u(s) for g, s in register.items()})
        _ABGELAUFEN["t"] = 0.0
        tneu = next((K.b64u(x) for x in reversed(bl_w.get("TNEU") or []) if len(x) == 4 + 64), "")
        frei_b = {x[:8].hex(): K.b64u(x) for x in (bl_w.get("FREI") or []) if len(x) == 8 + 8 + 64}
        nichts_weg = _wieder_aus_paket(alles, tag)
        vorher = _umschlaege_alle()
        _umschlaege_ersetzen(tag, {g.hex(): K.b64u(u) for g, u in umschlaege.items()})
        _schluesselwechsel_melden(tag, vorher, {g.hex(): K.b64u(u) for g, u in umschlaege.items()}, tneu)
        if lizenzen:
            _lizenzen_uebernehmen(lizenzen, nichts_weg)
        _automatik_aus_paket(alles, tag, len(umschlaege), nichts_weg)
        if alles.get("sperren") is not None:
            _notaus_uebernehmen({g.hex() for g in alles["sperren"]} | (set(_json_einst("notaus")) if nichts_weg else set()), frei_b)
        if alles.get("zugang") is not None:
            _zugang_uebernehmen(alles["zugang"], alles.get("auftraege") or {})
        ks_neu = _json_einst("ksiegel")
        for blk in ((alles.get("bloecke") or {}).get("KSIG") or []):
            if len(blk) == 32 + 64 + 1 + 20:
                ks_neu[blk[:32].hex()] = {"sig": K.b64u(blk[32:96]), "v": blk[97:97 + blk[96]].decode("ascii", "replace"), "t": int(time.time())}
        if ks_neu != _json_einst("ksiegel"):
            _einst("ksiegel", json.dumps(dict(sorted(ks_neu.items(), key=lambda x: x[1].get("t", 0))[-30:])))
        for blk in ((alles.get("bloecke") or {}).get("BPUB") or []):
            if len(blk) == 65 and blk[0] == 4 and _einst("brief_pub") != K.b64u(blk):
                _einst("brief_pub", K.b64u(blk))
        for blk in ((alles.get("bloecke") or {}).get("APUB") or []):
            if len(blk) == 65 and blk[0] == 4 and _einst("app_pub") != K.b64u(blk):
                _einst("app_pub", K.b64u(blk))
        ka_alt = _json_einst("kurier_ausweise")
        ka_neu = dict(ka_alt)
        for blk in ((alles.get("bloecke") or {}).get("KAUS") or []):
            if len(blk) == 16 + 65 + 4 + 64:
                ah = blk[:16].hex()
                if ka_neu.get(ah) != K.b64u(blk):
                    ka_neu[ah] = K.b64u(blk)
                    _rueck_ev(["ausok", ah])
        if ka_neu != ka_alt:
            _einst("kurier_ausweise", json.dumps(ka_neu))
        ga_alt = _json_einst("geraete_ausweise")
        ga_neu = dict(ga_alt)
        for blk in ((alles.get("bloecke") or {}).get("GAUS") or []):
            if len(blk) == 8 + 64:
                gh = blk[:8].hex()
                if gh not in ga_neu:
                    _rueck_ev(["gaus", gh])
                ga_neu[gh] = K.b64u(blk[8:])
        if ga_neu != ga_alt:
            _einst("geraete_ausweise", json.dumps(ga_neu))
        _logbuch_aus_paket(bl_w)
        kweg = ((alles.get("bloecke") or {}).get("KWEG") or [None])[-1]
        if kweg is not None:
            _einst("kweg_block", K.b64u(kweg))

        tdva = next((x for x in reversed(bl_w.get("TDVA") or []) if 4 + 2 + 2 + 64 <= len(x) <= TDVA_MAX), None)
        if tdva is not None:
            _einst("tdva_block", K.b64u(tdva))
        mf = (bl_w.get("MINF") or [None])[-1]
        if mf is not None:
            _einst("mf_da", "1")
            if len(mf) == 33 + 64:
                _einst("mf_block", K.b64u(mf))
        sb_alt = _json_einst("schluesselbriefe")
        sb_neu = False
        for blk in (bl_w.get("BSCH") or []):
            kb, e = blk[:8].hex(), sb_alt.get(blk[:8].hex())
            if len(blk) != 8 + 16 + 64 or not isinstance(e, dict) or e.get("a") != blk[8:24].hex():
                continue
            if e.get("b2") != K.b64u(blk[24:]):
                e["b2"], sb_neu = K.b64u(blk[24:]), True
            _rueck_ev(["sbok", "kb-" + kb])
        if sb_neu:
            _einst("schluesselbriefe", json.dumps(sb_alt))
        kzu = (bl_w.get("KZU1") or [None])[-1]
        if kzu is not None and len(kzu) >= 10 + 64:
            _einst("kzu_block", K.b64u(kzu))
        if alles.get("kuriere") is not None:
            _werkstatt_kuriere_uebernehmen(alles["kuriere"], alles.get("kurier_namen") or b"")

        res = {g.hex(): K.reservierung_text(a) for g, a in (alles.get("reserviert") or {}).items()}
        if nichts_weg:
            res = {**_json_einst("reserviert"), **res}
        if res != _json_einst("reserviert"):
            _einst("reserviert", json.dumps(res))
            _log("Reservierungen: %d Geraete nur fuer ihren Kurier" % len(res))
        wna = []
        for blk in ((alles.get("bloecke") or {}).get("WNA1") or []):
            if len(blk) >= 27 + 64 and blk[0] in (1, 2, 3):
                wna.append((blk[0], blk[1:17], int.from_bytes(blk[17:21], "big"), blk))
        for art_n, ziel, mid, text in list(alles.get("nachrichten") or []) + wna:
            if art_n in (4, 5):
                _kurier_sperre_setzen(art_n, ziel)
                continue
            if art_n == 7:
                a7 = ziel.hex() if any(ziel[4:16]) else None
                if not a7 and kuriere_fn:
                    t7 = [a for a in (kuriere_fn() or {}) if str(a).startswith(ziel[:4].hex())]
                    a7 = t7[0] if len(t7) == 1 else None
                if a7 and len(a7) == 32 and a7 != _einst("admin_adr"):

                    _kurier_sperre_setzen(4, bytes.fromhex(a7))
                continue
            if art_n in (8, 9):
                kb, sp = ziel[:8].hex(), _json_einst("brief_sperre")
                if art_n == 8 and kb not in sp:
                    sp[kb] = heute(); _einst("brief_sperre", json.dumps(sp)); _log("Goldbrief %s gesperrt (Werkstatt)" % kb[:4])
                elif art_n == 9 and kb in sp:
                    sp.pop(kb, None); _einst("brief_sperre", json.dumps(sp)); _log("Goldbrief %s wieder freigegeben (Werkstatt)" % kb[:4])
                continue
            if art_n == 10:
                erl = _json_einst("zurueck_erl")
                if str(mid) not in erl:
                    erl[str(mid)] = heute()
                    _einst("zurueck_erl", json.dumps(dict(list(erl.items())[-500:])))
                    g10 = ziel[:8].hex(); b10 = _bindung_get(g10)
                    if b10 and b10.get("adr"):
                        a10 = b10["adr"]; b10["adr"] = None; _bindung_setzen(g10, b10)
                        _log("Geraet %s... zurueckgenommen (Werkstatt) - Bindung an Kurier %s... still geloest" % (g10[:8], a10[:8]))
                continue
            if art_n == 6:
                erl = _json_einst("problem_erl")
                if str(mid) not in erl:
                    erl[str(mid)] = 1
                    _einst("problem_erl", json.dumps(dict(list(erl.items())[-2000:])))
                    a6, snr6 = ziel.hex(), int(text) if str(text).isdigit() else 0
                    if _problem_zu(a6, snr6):
                        _log("Problem von Kurier %s... in der Werkstatt erledigt" % a6[:8])
                    L6 = _json_einst_liste("admin_probleme")
                    for x in L6:
                        if x.get("adr") == a6 and 0 < int(x.get("snr") or 0) <= snr6:
                            x["erledigt"] = True
                    _einst("admin_probleme", json.dumps(L6))
                continue
            adr = None

            zmerk = _json_einst("nachr_ziel")

            nkey = "%d-%s" % (int(mid), bytes(ziel)[:16].hex())
            if nkey in zmerk:
                adr = zmerk[nkey] or None
            else:
                if art_n == 1:
                    adr = ziel.hex()
                elif art_n == 2:
                    b = _bindung_get(ziel[:8].hex())
                    adr = (b or {}).get("adr")
                elif art_n == 3 and kuriere_fn:
                    k8 = ziel[:4].hex()
                    treffer = [a for a in (kuriere_fn() or {}) if str(a).startswith(k8)]
                    adr = treffer[0] if len(treffer) == 1 else None
                zmerk[nkey] = adr or ""
                _einst("nachr_ziel", json.dumps(dict(list(zmerk.items())[-2000:])))

            st = _json_einst("nachr_status")
            if adr and (_hinweis(adr, "wn", "rot", "Nachricht von OFFK3Y", "", "kn-%d-%s" % (int(mid), adr), nachr_nr=int(mid), extra={"b": K.b64u(text)})
                        if isinstance(text, bytes) else
                        _hinweis(adr, "kunde", "rot", "Nachricht von OFFK3Y", text, "kn-%d-%s" % (int(mid), adr), nachr_nr=int(mid))):
                _log("Nachricht Nr. %d der Werkstatt an Kurier %s... abgelegt" % (int(mid), adr[:8]))
                if st.get(nkey) != "zugestellt":
                    st[nkey] = "zugestellt"; _rueck_ev(["nachr", int(mid), "zugestellt", heute()])
            elif not adr and nkey not in st:
                st[nkey] = "kein_kurier"; _rueck_ev(["nachr", int(mid), "kein_kurier", heute()])
            _einst("nachr_status", json.dumps(dict(list(st.items())[-2000:])))
        frei = 0
        for g, zeit in freigaben.items():
            b = _bindung_get(g.hex())
            if not b or zeit <= int(b.get("freigabe") or 0):
                continue
            if b.get("gesperrt"):

                _bindung_setzen(g.hex(), {"adr": None, "nr": b["nr"], "gesperrt": False, "freigabe": zeit})
                _wieder_frei_melden(b.get("adr"), g.hex(), frei_b.get(g.hex(), ""))
                frei += 1
            else:


                b["freigabe"] = zeit
                _bindung_setzen(g.hex(), b)
        _log("Paket angenommen: Tag %d, %d Umschlaege, %d neue im Register, %d Freigaben wirksam" % (tag, len(umschlaege), neue, frei))
        if not _im_vorrat and _einst("vorrat"):
            _einst("vorrat", "")
            _log("Vorrat verworfen (Tagespaket ohne Vorrat)")
        return {"ok": True, "tag": tag, "umschlaege": len(umschlaege), "neue_register": neue, "freigaben": frei,
                "siegel": quelle}


_paket_annehmen_innen = paket_annehmen


def paket_annehmen(roh, _im_vorrat=False):

    try:
        vorher = set(_json_einst("kurier_ausweise"))
    except Exception:
        vorher = None
    r = _paket_annehmen_innen(roh, _im_vorrat)
    if r.get("ok") and vorher is not None and steckbrief_fn:
        try:
            for adr in sorted(set(_json_einst("kurier_ausweise")) - vorher):
                if medion_zugelassen(adr):
                    steckbrief_fn(adr)
        except Exception as e:
            _log("Zulassung nach Paket: %s" % type(e).__name__)
    return r


WIEDER_FREI_TEXT = ("Dein OFFK3Y-Gerät ist wieder freigegeben. So verbindest du es neu: in OFFK3Y Kontakte → „Mein Code“ und diesen Code "
                    "mit dem Scanner des OFFK3Y-Geräts scannen → den Verbindungs-Code, den das OFFK3Y-Gerät dann zeigt, in OFFK3Y unter Chats scannen "
                    "(unten das Plus gedrückt halten) → danach oben auf „OFFK3Y“ tippen → „Tagescode zeigen“ und den Tagescode mit dem OFFK3Y-Gerät scannen.")


def _wieder_frei_melden(adr, g, blk=""):
    if adr:
        _hinweis(adr, "kunde", "ok", "Gerät wieder freigegeben", WIEDER_FREI_TEXT, "frei-%s-%d" % (g, int(time.time()) // 60), extra={"k": "frei", "b": blk})


def _notaus_uebernehmen(sperr, frei_b=None):

    alt = _json_einst("notaus")
    neu = {}
    gemeldet = {k: v for k, v in _json_einst("notaus_gemeldet").items() if k in sperr}
    for g in sperr:
        b = _bindung_get(g)
        if g in alt:
            neu[g] = True
        elif b and not b.get("gesperrt"):
            b["gesperrt"] = True; _bindung_setzen(g, b); neu[g] = True
            _log("Werkstatt-Not-Aus uebernommen: %s..." % g[:8])
            _rueck_ev(["notaus", g, 1, heute()])
        elif g not in gemeldet:
            gemeldet[g] = 1
            _rueck_ev(["notaus", g, 2 if not b else 1, heute()])
    for g in alt:
        if g not in sperr:
            b = _bindung_get(g)
            if b and b.get("gesperrt"):
                b["gesperrt"] = False; _bindung_setzen(g, b)
                _log("Werkstatt-Not-Aus aufgehoben: %s..." % g[:8])
                _wieder_frei_melden(b.get("adr"), g, (frei_b or {}).get(g, ""))
            _rueck_ev(["notaus", g, 0, heute()])
    _einst("notaus", json.dumps(neu))
    _einst("notaus_gemeldet", json.dumps(gemeldet))

def _praefixe(liste):

    return {str(x).lower() for x in (liste or []) if isinstance(x, str) and len(x) == 2 and all(c in "0123456789abcdef" for c in x.lower())}


EMPF_TOPF_MAX = 64
EMPF_MAX_TAG = 300
_EMPF_N = {"tag": 0, "n": {}}
def empf_hash(a):
    return hashlib.sha256(("OFFK3Y-E1|" + str(a or "").lower()).encode("ascii", "replace")).hexdigest()[:24]


def geraet_hash(g8):
    return hashlib.sha256(("OFFK3Y-G1|" + str(g8 or "").lower()).encode("ascii", "replace")).hexdigest()[:24]


def ka_pruefwert(a):
    return hashlib.sha256(("OFFK3Y-KA1|" + str(a or "").lower()).encode("ascii", "replace")).hexdigest()[:24]

def ka_verschluesseln(a, block):

    schl = hashlib.sha256(("OFFK3Y-KA2|" + str(a or "").lower()).encode("ascii", "replace")).digest()
    zufall = os.urandom(12)
    roh = str(block).encode("utf-8")
    strom = b"".join(hashlib.sha256(schl + zufall + i.to_bytes(4, "big")).digest() for i in range((len(roh) + 31) // 32))
    return (zufall + bytes(x ^ y for x, y in zip(roh, strom))).hex()


def _liste_pruefwert(obj):
    return hashlib.sha256(json.dumps(obj, sort_keys=True, separators=(",", ":")).encode("utf-8")).hexdigest()[:16]


def empfaenger_pruefen(adr, geheim, p=None, dp=None, alle=False, e=""):

    with _sperre:
        if not _adr_pruefen(adr, geheim):
            return {"ok": False, "fehler": "Adresse und Geheimnis passen nicht."}
        eigene = _gids_von(adr)
        if not eigene:
            return {"ok": True, "alle": 1} if alle else {"ok": True}
        if _EMPF_N["tag"] != heute():
            _EMPF_N["tag"], _EMPF_N["n"] = heute(), {}
        _EMPF_N["n"][adr] = _EMPF_N["n"].get(adr, 0) + 1
        if _EMPF_N["n"][adr] > EMPF_MAX_TAG:
            return {"ok": False, "fehler": "Heute zu viele Abfragen – morgen wieder."}
        if not alle and len(_praefixe(p)) + len(_praefixe(dp)) > EMPF_TOPF_MAX:
            return {"ok": False, "fehler": "Zu viele auf einmal."}

        eigen_abgelaufen, eigen_bis = False, None
        for g in eigene:
            b = _bindung_get(g) or {}
            ende, _akt = _ende(g)
            if b.get("gesperrt"):
                eigen_abgelaufen = True
            elif ende is not None and ende < heute():
                eigen_abgelaufen, eigen_bis = True, _datum(ende)
        pre, dpre = _praefixe(p), _praefixe(dp)
        stand, geraete = {}, []
        if pre or dpre or alle:
            nach_adr = {}
            for g, b in _alle_bindungen():
                a = str(b.get("adr") or "").lower()
                if not a:
                    continue
                if alle or a[:2] in pre:
                    nach_adr.setdefault(a, []).append((g, b))
                if alle and not b.get("gesperrt"):
                    geraete.append([geraet_hash(str(g).lower()[:8]), empf_hash(a)])
                elif str(g).lower()[:2] in dpre and not b.get("gesperrt"):
                    geraete.append([str(g).lower()[:8], empf_hash(a)])
            for a, gl in nach_adr.items():
                h = empf_hash(a)
                if any(b.get("gesperrt") for g, b in gl):
                    stand[h] = "v"
                elif all((_ende(g)[0] is not None and _ende(g)[0] < heute()) for g, b in gl):
                    stand[h] = "a"
                else:
                    stand[h] = "g"
        if (pre or alle) and kuriere_fn:
            for a in (kuriere_fn() or {}):
                a = str(a).lower()
                if (alle or a[:2] in pre) and kurier_gesperrt(a):
                    stand[empf_hash(a)] = "v"
        if alle:
            geraete.sort()
            pw = _liste_pruefwert([stand, geraete])
            if str(e or "") == pw:
                return {"ok": True, "alle": 1, "gleich": 1, "e": pw, "eigen_abgelaufen": eigen_abgelaufen, "eigen_bis": eigen_bis}
            return {"ok": True, "alle": 1, "e": pw, "stand": stand, "geraete": geraete, "eigen_abgelaufen": eigen_abgelaufen, "eigen_bis": eigen_bis}
        return {"ok": True, "stand": stand, "geraete": geraete, "eigen_abgelaufen": eigen_abgelaufen, "eigen_bis": eigen_bis}


def _json_einst(name):
    try:
        return json.loads(_einst(name) or "{}")
    except ValueError:
        return {}

def _plus_monate(tag, monate):
    d = datetime.date(1970, 1, 1) + datetime.timedelta(days=int(tag))
    m = d.month - 1 + int(monate)
    j, m = d.year + m // 12, m % 12 + 1
    letzter = (datetime.date(j + (m == 12), m % 12 + 1, 1) - datetime.timedelta(days=1)).day
    return (datetime.date(j, m, min(d.day, letzter)) - datetime.date(1970, 1, 1)).days

FRIST_MONATE = 2

def _wieder_aus_paket(alles, tag):

    b = next((x for x in reversed((alles.get("bloecke") or {}).get("WHER") or []) if len(x) == 12), None)
    if b is None:
        return False
    ab, kennung = int.from_bytes(b[:4], "big"), "w" + b[4:].hex()
    if _einst("wher_stand") == kennung:
        return True
    ev = []
    for x in _json_einst("kurier_ausweise").values():
        r = K.von_b64u(x)
        if len(r) == 149 and int.from_bytes(r[81:85], "big") >= ab:
            ev.append(["whs", "KAUS", x])
    for d, e in _json_einst("ksiegel").items():
        v = str(e.get("v") or "").encode("ascii", "replace")[:20]
        if v.startswith(b"v"):
            ev.append(["whs", "KSIG", K.b64u(bytes.fromhex(d) + K.von_b64u(e["sig"]) + bytes([len(v)]) + v.ljust(20, bytes(1)))])
    for art, name in (("KWEG", "kweg_block"), ("KZU1", "kzu_block"), ("TDVA", "tdva_block")):
        x = _einst(name) or ""
        if x and len(x) <= 40000:
            ev.append(["whs", art, x])
    da, L = {g.hex(): z for g, z in (alles.get("lizenzen") or {}).items()}, _json_einst("lizenz")
    gesperrt = {g.hex() for g in alles.get("sperren") or []}
    for g, sig in _json_einst("geraete_ausweise").items():
        if g in L and g not in da and g not in gesperrt:
            ev.append(["whs", "GAUS", K.b64u(bytes.fromhex(g) + K.von_b64u(sig))])
    for g, (m, f, h, o) in da.items():
        s = L.get(g)
        if s and _lizenz_neuer(s, m, f, o):
            ev.append(["whl", g, int(s["g"]), int(s.get("o") or 0), int(s.get("h") or h), int(s.get("f") or f or 0)])
    codes, benutzt = {h.hex() for h in alles.get("codes") or {}}, _json_einst("codes_benutzt")
    for h, m in _json_einst("codes").items():
        if h not in codes and h not in benutzt:
            ev.append(["whc", h, int(m)])
    for h, x in benutzt.items():
        if h in codes and x.get("gid") in da:
            ev.append(["code", h, x["gid"], int(x["tag"])])
    for g, t in _json_einst("aktivierung").items():
        if g in da:
            ev.append(["akt", g, int(t)])
    for g in da:
        if (L.get(g) or {}).get("e") is not None:
            ev.append(["ende", g, int(L[g]["e"])])
    _einst("bind_snap", "")
    _einst("kur_stand", "")
    ev.append(["whok", kennung, len(ev)])
    for e in ev:
        _rueck_ev(e)
    _einst("wher_stand", kennung)
    _log("Offline-Server wiederhergestellt (Stand Tag %d): %d Eintraege gehen mit dem Rueckfilm zurueck" % (ab, len(ev) - 1))
    return True


def _lizenz_neuer(s, m, f, o):

    return int(o or 0) < int(s.get("o") or 0) or int(m) < int(s["g"]) or int(f or 0) < int(s.get("f") or 0)


def _lizenzen_uebernehmen(lizenzen, nichts_weg=False):

    L, akt, h0 = _json_einst("lizenz"), _json_einst("aktivierung"), heute()
    for g, (m, f, h, o) in lizenzen.items():
        gid = g.hex()
        s = L.get(gid)
        if nichts_weg and s is not None and _lizenz_neuer(s, m, f, o):
            continue
        if s is None:
            s = {"g": int(m), "e": None, "w": 0, "wb": None, "o": 0}
            if o is None and int(m) == 0:
                s["e"] = int(h)
            elif gid in akt:
                s["e"] = _plus_monate(min(int(akt[gid]), int(f if f is not None else akt[gid])), int(m))
        neu_frist = f is not None and int(f) > int(s.get("f") or 0) and "f" in s
        s["f"] = int(f) if f is not None else s.get("f", h0)
        if neu_frist and int(s.get("w") or 0) > 0:
            s["wb"] = max(int(s.get("wb") or 0), int(f))
        s["h"] = max(int(h), int(s.get("h") or 0)) if nichts_weg else int(h)
        if o is None:
            if int(m) == 0:
                s["e"] = int(h)
            elif int(m) != s["g"] and s["e"] is not None:
                s["e"] = _plus_monate(s["e"], int(m) - s["g"])
            s["g"] = int(m)
        elif int(o) > int(s.get("o") or 0):
            s.update({"e": int(h), "w": 0, "wb": None, "o": int(o), "g": int(m)})
            _log("Lizenz %s: von Hand bis %s" % (gid, _datum(h)))
        elif int(m) != s["g"]:
            d, s["g"] = int(m) - s["g"], int(m)
            if s["e"] is None:
                pass
            elif s["e"] >= h0 and not s["w"]:
                s["e"] = _plus_monate(s["e"], d)
                _log("Lizenz %s: %+d Monate -> bis %s" % (gid, d, _datum(s["e"])))
            elif d > 0:
                s["w"] = int(s["w"]) + d
                s["wb"] = _plus_monate(h0, FRIST_MONATE)
                _log("Lizenz %s: %d Monate nachgekauft - starten beim naechsten Kontakt, spaetestens %s" % (gid, s["w"], _datum(s["wb"])))
        L[gid] = s
    _einst("lizenz", json.dumps(L))

def _frist_vorbei(gid):
    s = _json_einst("lizenz").get(gid)
    if not s:
        return False
    h0 = heute()
    if s["e"] is None:
        return h0 > int(s.get("f") or h0)
    return int(s.get("w") or 0) > 0 and int(s["e"]) < h0 and s.get("wb") is not None and h0 > int(s["wb"])

def _lizenz_start(gid, aktiv):

    L = _json_einst("lizenz")
    s = L.get(gid)
    if not s or not aktiv or _frist_vorbei(gid):
        return
    h0, neu = heute(), False
    if s["e"] is None:
        s["e"] = _plus_monate(h0, int(s["g"]))
        neu = True
    if int(s.get("w") or 0) > 0:
        s["e"], s["w"], s["wb"], neu = _plus_monate(h0, int(s["w"])), 0, None, True
        _log("Lizenz %s: Nachkauf gestartet am %s -> bis %s" % (gid, _datum(h0), _datum(s["e"])))
    if neu:
        L[gid] = s
        _einst("lizenz", json.dumps(L))
        _rueck_ev(["ende", gid, int(s["e"])])

def _ende(gid):

    _lizenz_start(gid, False)
    s = _json_einst("lizenz").get(gid)
    akt = _json_einst("aktivierung").get(gid)
    if not s:
        bis = _laufzeiten().get(gid)
        if bis is None:
            return None, akt
        m = int(_json_einst("laufzeit_monate").get(gid) or 0)
        if m > 0 and akt is not None:
            return min(int(bis), _plus_monate(int(akt), m)), akt
        return int(bis), akt
    h0 = heute()
    if s["e"] is None:
        e = _plus_monate(h0, int(s["g"])) if not _frist_vorbei(gid) else h0 - 1
    else:
        e = int(s["e"])
    if int(s.get("w") or 0) > 0 and e < h0 and not _frist_vorbei(gid):
        e = _plus_monate(h0, int(s["w"]))
    return min(e, max(int(s["h"]), int(s.get("hc") or 0))), akt


UPDATE_MAX = 4 * 1024 * 1024


UPDATE_VARIANTEN_MAX = 6


def _update_stand():

    u = _json_einst("update")
    if u.get("b64"):
        u = {"v": u.get("v"), "varianten": {"0": {"b64": u["b64"], "sha": u.get("sha"), "zeit": u.get("zeit", 0)}}}
    var = u.get("varianten") or {}
    ws = _siegel()[0]
    if not u.get("v") or not var or not ws:
        return {"v": None, "varianten": {}}
    if u.get("ws") != ws:
        if u.get("ws"):
            return {"v": None, "varianten": {}}
        try:
            pub = K.von_b64u(ws)
            echt = all(K.ecdsa_pruefen(pub, r_[:-64], r_[-64:]) for r_ in (K.von_b64u(w["b64"]) for w in var.values()))
        except Exception:
            echt = False
        if not echt:
            return {"v": None, "varianten": {}}
        _einst("update", json.dumps({"v": u["v"], "varianten": var, "ws": ws}))
    return {"v": u.get("v"), "varianten": var}


def update_annehmen(roh):
    with _sperre:
        ws_b64, _q = _siegel()
        if not ws_b64:
            return {"ok": False, "fehler": "Der Server kennt das Werkstatt-Siegel noch nicht."}
        if len(roh) < 4 + 4 + 1 + 64 or roh[:4] not in (b"BVU1", b"BVU2"):
            return {"ok": False, "fehler": "Das ist kein Update."}
        if not K.ecdsa_pruefen(K.von_b64u(ws_b64), roh[:-64], roh[-64:]):
            _log("Update ABGELEHNT (Unterschrift stimmt nicht)")
            return {"ok": False, "fehler": "Unterschrift der Werkstatt stimmt nicht."}
        build = int.from_bytes(roh[4:8], "big")
        basis = int.from_bytes(roh[8:12], "big") if roh[:4] == b"BVU2" else 0
        if roh[:4] == b"BVU2" and not 0 < basis < build:
            return {"ok": False, "fehler": "Das ist kein Update."}
        alt = _update_stand()
        if alt.get("v") and int(alt["v"]) > build:
            return {"ok": False, "fehler": "Es liegt schon ein neueres Update bereit (Build %s)." % alt["v"]}
        var = alt["varianten"] if alt.get("v") and int(alt["v"]) == build else {}
        var[str(basis)] = {"b64": K.b64u(roh), "sha": hashlib.sha256(roh).hexdigest(), "zeit": int(time.time())}
        while len(var) > UPDATE_VARIANTEN_MAX:
            del var[min(var, key=lambda k: var[k].get("zeit", 0))]
        _einst("update", json.dumps({"v": build, "varianten": var, "ws": ws_b64}))
        _log("Update fuer Offline-Geraete angenommen: Build %d %s (%.0f KB)" % (build, "von Build %d" % basis if basis else "voll", len(roh) / 1024))
        return {"ok": True, "v": build, "b": basis, "bytes": len(roh)}


def update_info(mit_daten=False, basis=None):

    u = _update_stand()
    var = u["varianten"]
    if not u.get("v") or not var:
        return {"ok": True, "v": None}
    liste = sorted(((int(k), w) for k, w in var.items()), key=lambda x: (x[0] == 0, -x[0]))
    wahl = liste[0]
    if basis is not None and str(basis) in var:
        wahl = (int(basis), var[str(basis)])
    erg = {"ok": True, "v": u["v"], "b": wahl[0], "sha": wahl[1]["sha"], "bytes": len(K.von_b64u(wahl[1]["b64"])),
           "varianten": [{"b": k, "sha": w["sha"], "bytes": len(K.von_b64u(w["b64"]))} for k, w in liste]}
    if mit_daten:
        erg["b64"] = wahl[1]["b64"]
        erg["ws"] = _siegel()[0]
    return erg


def _laufzeiten():
    try:
        return json.loads(_einst("laufzeiten") or "{}")
    except ValueError:
        return {}


def _datum(tag):
    return (datetime.date(1970, 1, 1) + datetime.timedelta(days=int(tag))).strftime("%d.%m.%Y")

def _adr_pruefen(adr, geheim):
    try:
        return (isinstance(adr, str) and isinstance(geheim, str) and len(adr) == 32 and len(geheim) == 64
                and hashlib.sha256(bytes.fromhex(geheim)).hexdigest()[:32] == adr)
    except ValueError:
        return False


GEMELDET_TEXT = ("Das ist nicht das OFFK3Y, für das dieses OFFK3Y-Gerät vorgesehen ist. Wir haben es gemeldet und prüfen das – "
                 "wir melden uns bei dir. Die Prüfung dauert meist bis zu einer Stunde.")


def _luhn(ziffern):
    s = 0
    for i, c in enumerate(reversed(str(ziffern))):
        d = int(c) * (2 if i % 2 == 0 else 1)
        s += d - 9 if d > 9 else d
    return (10 - s % 10) % 10


def _mit_p(nr):
    return "%s – %d" % (nr, _luhn(nr.replace(" ", ""))) if nr else ""


def _falsch_melden(gid, adr, pub, res):
    pub = str(pub or "").lower()
    knr = K.sicherheitsnummer(adr, pub) if len(pub) == 130 and pub.startswith("04") else ""
    soll = _mit_p(res) if K.nummer_normal(res) else "Kurier " + str(res)[:8] + "…"
    neu = hinweis_admin("rot", "Falscher Kurier",
                        "Gerät %s…: reserviert für %s – gescannt von %s. Zahlendreher? Dann in der Werkstatt beim Gerät "
                        "„Diesen Kurier freigeben“. Ganz andere Nummer? Erst mit dem Kunden sprechen."
                        % (gid[:8], soll, _mit_p(knr) if knr else "Kurier " + adr[:8] + "…"),
                        "falsch-%s-%s-%d" % (gid, adr, heute()))
    if neu:
        _rueck_ev(["falsch", gid, adr, knr, heute()])


AUTO_FREI_MAX_ZIFFERN = 0


def _fast_gleich(a, b):
    za, zb = str(a).replace(" ", ""), str(b).replace(" ", "")
    return len(za) == len(zb) == 20 and sum(1 for x, y in zip(za, zb) if x != y) <= AUTO_FREI_MAX_ZIFFERN


def _weiter_setzen(alt_adr, neu_adr, gid, pub="", beweis=""):

    m = _json_einst("weiter")
    m.pop(neu_adr, None)
    for k, v in m.items():
        if v.get("neu") == alt_adr:
            v["neu"] = neu_adr; v["gid"] = gid; v["pub"] = pub; v["b"] = beweis
    m[alt_adr] = {"neu": neu_adr, "gid": gid, "pub": pub, "b": beweis, "t": int(time.time())}
    _einst("weiter", json.dumps(dict(list(m.items())[-20000:])))


PROBLEM_MAX_TAG = 3
PROBLEM_MAX_ALLE_TAG = 40


NACHTRAG_MAX_TAG = 80
NACHTRAG_OHNE_TAG = 10
NACHTRAG_OHNE_ALLE_TAG = 100
_laut_zuletzt = [0.0]


def _laut_ohne_konto():

    n = time.time()
    if n - _laut_zuletzt[0] >= 600:
        _laut_zuletzt[0] = n
        return True
    return False
BILD_MAX = 700000
def _problem_zu(adr, snr):

    o = _json_einst("problem_offen")
    if adr in o and int(o[adr]) <= int(snr or 0):
        del o[adr]
        _einst("problem_offen", json.dumps(o))
        return True
    return False
def problem_melden(adr, geheim, b64, b64_admin=None, b64_bild=None, b64_shop=None):
    with _sperre:
        if not _adr_pruefen(adr, geheim):
            return {"ok": False, "fehler": "Adresse und Geheimnis passen nicht."}
        try:
            roh = K.von_b64u(str(b64 or ""))
        except Exception:
            return {"ok": False, "fehler": "Meldung beschädigt."}
        if len(roh) < 101 or len(roh) > 6000 or roh[:4] != b"BVP1":
            return {"ok": False, "fehler": "Meldung beschädigt."}
        z = _json_einst("problem_zahl")
        schl = "%s-%d" % (adr, heute())
        if int(z.get(schl) or 0) >= PROBLEM_MAX_TAG:
            return {"ok": False, "fehler": "Du hast heute schon mehrere Probleme gemeldet – wir melden uns bei dir. Morgen kannst du wieder melden."}
        ohne = "ohne-%d" % heute()
        mit_geraet = bool(_gids_von(adr))
        if not mit_geraet and int(z.get(ohne) or 0) >= PROBLEM_MAX_ALLE_TAG:
            return {"ok": False, "fehler": "Heute sind schon sehr viele Meldungen eingegangen – bitte morgen nochmal."}
        if not mit_geraet:
            z[ohne] = int(z.get(ohne) or 0) + 1
        z[schl] = int(z.get(schl) or 0) + 1
        _einst("problem_zahl", json.dumps({k: v for k, v in z.items() if k.endswith("-%d" % heute())}))
        snr = int(_einst("problem_snr") or 0) + 1
        _einst("problem_snr", str(snr))
        o = _json_einst("problem_offen"); o[adr] = snr; _einst("problem_offen", json.dumps(o))
        shop = _shop_ablegen("problem", b64_shop, mit_geraet)
        if mit_geraet or not shop or _rueck_platz():
            _rueck_ev(["problem", adr, K.b64u(roh), heute(), snr])
        online = _admin_problem_ablegen(adr, b64_admin, snr, b64_bild)
        hinweis_admin("info", "Problem gemeldet", ("Die Meldung erscheint gleich hier im Chat." if shop else
                      "Ein Kunde hat ein Problem gemeldet. Lesen und antworten: auf „OFFK3Y“ tippen → Online-Werkstatt."
                      if online else "Ein Kunde hat ein Problem gemeldet. Der Text ist nur für die Werkstatt lesbar – nach dem nächsten Rückfilm steht er dort unter „Gemeldete Probleme“."),
                      "problem-%s-%d-%d" % (adr, heute(), z[schl]))
        return {"ok": True}


ANM_MAX_TAG = 5
ANM_MAX_ALLE_TAG = 500


ANM_FENSTER = ((60, 10), (3600, 100))
ANM_VIELE_TAG = 400
_anm_neu = []


def nachtrag_melden(adr, geheim, b64, b64_admin=None, b64_shop=None):

    with _sperre:
        if not _adr_pruefen(adr, geheim):
            return {"ok": False, "fehler": "Adresse und Geheimnis passen nicht."}
        snr = int(_json_einst("problem_offen").get(adr) or 0)
        if not snr:
            return {"ok": False, "fehler": "Dein Problem ist schon erledigt. Bei einem neuen Problem: oben auf „OFFK3Y“ tippen → „Problem melden“.", "zu": True}
        try:
            roh = K.von_b64u(str(b64 or ""))
        except Exception:
            return {"ok": False, "fehler": "Nachricht beschädigt."}
        if len(roh) < 101 or len(roh) > 6000 or roh[:4] != b"BVP1":
            return {"ok": False, "fehler": "Nachricht beschädigt."}
        z = _json_einst("nachtrag_zahl")
        schl = "%s-%d" % (adr, heute())
        mit_geraet = bool(_gids_von(adr))
        ohne = "ohne-%d" % heute()
        if int(z.get(schl) or 0) >= (NACHTRAG_MAX_TAG if mit_geraet else NACHTRAG_OHNE_TAG):
            return {"ok": False, "fehler": "Heute keine weiteren Nachrichten – wir melden uns bei dir."}
        if not mit_geraet and int(z.get(ohne) or 0) >= NACHTRAG_OHNE_ALLE_TAG:
            return {"ok": False, "fehler": "Heute sind schon sehr viele Nachrichten eingegangen – bitte morgen nochmal."}
        if not mit_geraet:
            z[ohne] = int(z.get(ohne) or 0) + 1
        z[schl] = int(z.get(schl) or 0) + 1
        _einst("nachtrag_zahl", json.dumps({k: v for k, v in z.items() if k.endswith("-%d" % heute())}))
        shop = _shop_ablegen("problem", b64_shop, mit_geraet)
        if mit_geraet or not shop or _rueck_platz():
            _rueck_ev(["nachtrag", adr, K.b64u(roh), heute(), snr])
        L = _json_einst_liste("admin_probleme")
        p = next((x for x in reversed(L) if x.get("adr") == adr and int(x.get("snr") or 0) == snr), None)
        if p and b64_admin:
            try:
                ra = K.von_b64u(str(b64_admin))
            except Exception:
                ra = b""
            if 101 <= len(ra) <= 9000 and ra[:4] == b"BVP2":
                p["n"] = (p.get("n") or [])[-(59 if mit_geraet else 19):] + [{"t": int(time.time() * 1000), "c": K.b64u(ra)}]
                p["erledigt"] = False
                _einst("admin_probleme", json.dumps(L))
        hinweis_admin("info", "Nachricht zu einem Problem", "Die Nachricht erscheint gleich hier im Chat." if shop else "Ein Kunde hat zu seinem Problem geschrieben. Lesen und antworten: auf „OFFK3Y“ tippen → Online-Werkstatt.",
                      ("nachtrag-%s-%d-%d" % (adr, heute(), z[schl])) if mit_geraet else ("nachtrag-%s-%d" % (adr, heute())),
                      laut=mit_geraet or _laut_ohne_konto())
        return {"ok": True}


def medion_zugelassen(adr):

    adr = str(adr or "")
    return len(adr) == 32 and adr in _json_einst("kurier_ausweise") and not kurier_gesperrt(adr)


def anmeldung_melden(adr, geheim, b64, art="anm"):

    r = _anmeldung_melden(adr, geheim, b64, art)


    if r.get("ok") and r.get("_neu") and steckbrief_fn and medion_zugelassen(adr):
        try:
            steckbrief_fn(adr)
        except Exception as e:
            _log("Steckbrief-Verzeichnis: %s" % e)
    r.pop("_neu", None)
    return r


def _anm_platz(z):

    nun = time.time()
    _anm_neu[:] = [x for x in _anm_neu if 0 <= nun - x < 3600]
    tag = sum(1 for k in z if k.startswith("neu:") and k.endswith("-%d" % heute()))
    if tag >= ANM_MAX_ALLE_TAG:
        hinweis_admin("rot", "Anmelde-Grenze erreicht", "Heute haben sich schon %d neue Kuriere angemeldet. Weitere kommen erst morgen dran." % tag,
                      "anm-voll-%d" % heute())
        return False
    if tag >= ANM_VIELE_TAG:
        hinweis_admin("info", "Viele neue Anmeldungen", "Heute schon über %d neue Kuriere. Bei %d ist für heute Schluss." % (ANM_VIELE_TAG, ANM_MAX_ALLE_TAG),
                      "anm-viele-%d" % heute(), laut=False)
    for sek, hoechstens in ANM_FENSTER:
        if sum(1 for x in _anm_neu if nun - x < sek) >= hoechstens:
            if sek >= 3600:
                hinweis_admin("rot", "Auffällig viele Anmeldungen", "Über %d neue Kuriere in einer Stunde. Weitere kommen automatisch später dran. "
                              "Du musst nichts tun." % hoechstens, "anm-schwall-%d" % (int(nun) // 21600))
            return False
    return True

def _anmeldung_melden(adr, geheim, b64, art):
    with _sperre:
        if not _adr_pruefen(adr, geheim):
            return {"ok": False, "fehler": "Adresse und Geheimnis passen nicht."}
        try:
            roh = K.von_b64u(str(b64 or ""))
        except Exception:
            return {"ok": False, "fehler": "Anmeldung beschädigt."}
        if len(roh) < 101 or len(roh) > 2000 or roh[:4] != b"BVP1":
            return {"ok": False, "fehler": "Anmeldung beschädigt."}


        if kurier_gesperrt(adr):
            return {"ok": True}
        z = _json_einst("anm_zahl")
        schl = "%s%s-%d" % ("" if art == "anm" else art + ":", adr, heute())
        if int(z.get(schl) or 0) >= ANM_MAX_TAG:
            return {"ok": False, "fehler": "Heute keine weitere Anmeldung."}
        neu_schl = "neu:%s-%d" % (adr, heute())
        ist_neu = neu_schl not in z and adr not in _json_einst("kurier_ausweise")
        if ist_neu and not _anm_platz(z):
            return {"ok": False, "fehler": "Gerade melden sich sehr viele an – das geht gleich von selbst weiter."}
        if not _rueck_platz() and not _gids_von(adr):
            return {"ok": False, "fehler": "Gerade sind sehr viele Meldungen unterwegs – bitte später nochmal."}
        if ist_neu:
            z[neu_schl] = 1
            _anm_neu.append(time.time())
        z[schl] = int(z.get(schl) or 0) + 1
        _einst("anm_zahl", json.dumps({k: v for k, v in z.items() if k.endswith("-%d" % heute())}))
        _rueck_ev([art, adr, K.b64u(roh), heute()])
        return {"ok": True, "_neu": True}


def geraet_pruefen(adr, geheim, gid):

    with _sperre:
        if not _adr_pruefen(adr, geheim):
            return {"ok": False, "fehler": "Adresse und Geheimnis passen nicht."}
        g = str(gid or "").lower()
        b = _bindung_get(g) if len(g) == 16 else None
        return {"ok": True, "passt": bool(b and b.get("adr") == adr and not b.get("gesperrt"))}

def werkstatt_schluessel():
    z = _zugang()
    return {"ok": bool(_einst("wk_pub")), "wk_pub": _einst("wk_pub") or "", "zugang": (z or {}).get("block") or "", "ws": _siegel()[0] or ""}


def _umzug_kennung(alt):
    return hashlib.sha256(("OFFK3Y-U1i|" + alt).encode("ascii", "replace")).hexdigest()[:24]


def _umzug_verpacken(alt, inhalt):
    import secrets
    from cryptography.hazmat.primitives.ciphers.aead import AESGCM
    n = secrets.token_bytes(12)
    s = hashlib.sha256(("OFFK3Y-U1k|" + alt).encode("ascii", "replace")).digest()
    return K.b64u(n + AESGCM(s).encrypt(n, json.dumps(inhalt, separators=(",", ":")).encode("utf-8"), b"OFFK3Y-U1"))


def zu_hash(eintrag):
    return hashlib.sha256(("OFFK3Y-Z1|" + str(eintrag)).encode("ascii", "replace")).hexdigest()[:24]


def umzug_abfragen(adr, geheim, adressen):
    with _sperre:
        if not _adr_pruefen(adr, geheim):
            return {"ok": False, "fehler": "Adresse und Geheimnis passen nicht."}
        m = _json_einst("weiter")
        aus = {}


        for a, v in m.items():
            b = _bindung_get(v.get("gid", ""))
            if b and b.get("adr") == v.get("neu") and not b.get("gesperrt"):
                aus[_umzug_kennung(a)] = _umzug_verpacken(a, {"a": v["neu"], "p": v.get("pub") or "", "b": v.get("b") or ""})


        return {"ok": True, "weiter": aus, "zu_b": _einst("kzu_block") or "", "mf_b": _einst("mf_block") or "",
                "zu_a": [{"b": x.get("b", ""), "s": x.get("s", "")} for x in _json_einst_liste("zu_admin")[-100:]]}

def _andere_loesen(gid, adr):

    for g in _gids_von(adr):
        if g == gid:
            continue
        b = _bindung_get(g) or {}
        _bindung_setzen(g, {"adr": None, "nr": int(b.get("nr") or 0), "gesperrt": bool(b.get("gesperrt")), "freigabe": int(b.get("freigabe") or 0)})
        _log("Handy %s: Verbindung zu Kurier %s... geloest (Kurier hat ein neues Geraet %s)" % (g, adr[:8], gid))

def binden(code, k_adr=None, k_pub=None):

    with _sperre:
        try:
            roh = K.von_b64u(str(code).replace("QRTB.", "", 1).split("|")[0])
        except Exception:
            return {"ok": False, "fehler": "Code beschaedigt"}


        if len(roh) != 161:
            return {"ok": False, "fehler": "Das ist kein Verbindungs-Code eines OFFK3Y-Geräts."}
        gid, adr, nr = roh[:8], roh[8:24], int.from_bytes(roh[24:32], "big")
        sig = roh[97:]
        spub = roh[32:97].hex()
        if k_pub is not None and str(k_pub).lower() != spub:
            _log("Bindung ABGELEHNT fuer %s: unterschriebener Kurier-Schluessel passt nicht zum einreichenden Kurier" % gid.hex())
            return {"ok": False, "fehler": "Dieser Verbindungs-Code gehört zu einem anderen OFFK3Y. Verbinde dein OFFK3Y-Gerät mit deinem eigenen OFFK3Y."}
        k_pub = spub
        if k_adr is not None and str(k_adr).lower() != adr.hex():
            _log("Bindung ABGELEHNT fuer %s: Code traegt Kurier %s..., eingereicht von %s..." % (gid.hex(), adr.hex()[:8], str(k_adr)[:8]))
            return {"ok": False, "fehler": "Dieser Verbindungs-Code gehört zu einem anderen OFFK3Y. Verbinde dein OFFK3Y-Gerät mit deinem eigenen OFFK3Y: am Gerät „Kurier-Code scannen“ und den Code aus diesem OFFK3Y nehmen."}
        sig_pub_b64 = _register_get(gid.hex())
        if not sig_pub_b64:
            return {"ok": False, "fehler": "Dieses OFFK3Y-Gerät ist dem Server noch nicht bekannt – neue Geräte kommen mit dem nächsten Abgleich, das dauert meist 5–10 Minuten. Scanne den Code vom OFFK3Y-Gerät dann einfach nochmal."}
        if not K.bindung2_pruefen(K.von_b64u(sig_pub_b64), roh[:97], sig):
            _log("Bindung ABGELEHNT (Unterschrift falsch) fuer %s" % gid.hex())
            hinweis_admin("rot", "Verbindung mit falscher Unterschrift",
                          "Jemand wollte einen Kurier mit Gerät %s verbinden, aber die Unterschrift des Geräts stimmte nicht. Abgelehnt – nichts passiert. "
                          "Kommt das öfter, versucht vielleicht jemand, sich als dieses Gerät auszugeben." % gid.hex()[:8], "bind-falsch-%s-%d" % (gid.hex(), heute()))
            return {"ok": False, "fehler": "Unterschrift des OFFK3Y-Geräts stimmt nicht."}
        auto_knr = ""
        res = _json_einst("reserviert").get(gid.hex())
        if res and K.nummer_normal(res):
            pub = str(k_pub or "").lower()
            pub_ok = (str(k_adr or "").lower() == adr.hex() and len(pub) == 130 and pub.startswith("04")
                      and all(c in "0123456789abcdef" for c in pub))
            knr = K.sicherheitsnummer(adr.hex(), pub) if pub_ok else ""
            if knr and knr != res and _fast_gleich(knr, res):
                auto_knr = knr
            elif not knr or knr != res:
                _log("Bindung ABGELEHNT fuer %s: reserviert fuer Nr. %s..., Kurier %s... passt nicht" % (gid.hex(), res[:9], adr.hex()[:8]))
                if str(k_adr or "").lower() == adr.hex():
                    _falsch_melden(gid.hex(), adr.hex(), pub, res)
                return {"ok": False, "fehler": GEMELDET_TEXT, "reserviert": True, "gemeldet": True}
            gn = _json_einst("res_nummer")
            soll = [adr.hex(), res] + ([auto_knr] if auto_knr else [])
            if gn.get(gid.hex()) != soll:
                gn[gid.hex()] = soll
                _einst("res_nummer", json.dumps(gn))
        elif res and res != adr.hex():
            _log("Bindung ABGELEHNT fuer %s: reserviert fuer Kurier %s..., Code traegt %s..." % (gid.hex(), res[:8], adr.hex()[:8]))
            _falsch_melden(gid.hex(), adr.hex(), k_pub, res)
            return {"ok": False, "fehler": GEMELDET_TEXT, "reserviert": True, "gemeldet": True}
        alt = _bindung_get(gid.hex())
        if alt and nr == int(alt["nr"]) and alt.get("adr") == adr.hex() and not alt.get("gesperrt"):


            _andere_loesen(gid.hex(), adr.hex())
            return {"ok": True, "gid": gid.hex(), "umzug": False, "schon": True}
        if alt and nr <= int(alt["nr"]):
            return {"ok": False, "fehler": "Dieser Verbindungs-Code ist veraltet (es gibt schon einen neueren)."}
        if _frist_vorbei(gid.hex()):
            _log("Verbinden fuer %s abgelehnt: Aktivierungsfrist vorbei" % gid.hex())
            return {"ok": False, "fehler": "Die Aktivierungsfrist dieses OFFK3Y-Geräts ist abgelaufen. Bitte beim Verkäufer melden – er gibt die Aktivierung wieder frei."}
        if alt and alt.get("gesperrt"):

            _log("Umzug fuer %s ABGELEHNT (als verloren gemeldet, keine Freigabe der Werkstatt)" % gid.hex())
            return {"ok": False, "fehler": "Dieses OFFK3Y-Gerät ist als verloren gemeldet. Neu verbinden geht erst, wenn der OFFK3Y-Service es wieder freigibt."}


        for anderer in _gids_von(adr.hex()):
            if anderer != gid.hex():
                ab = _bindung_get(anderer)
                if ab:
                    ab["adr"] = None
                    _bindung_setzen(anderer, ab)
                    _log("Alte Verbindung %s -> Kurier %s... geloest (neues Handy %s)" % (anderer, adr.hex()[:8], gid.hex()))
        _bindung_setzen(gid.hex(), {"adr": adr.hex(), "nr": nr, "gesperrt": False, "freigabe": (alt or {}).get("freigabe") or 0},
                        K.b64u(roh))
        if alt and alt.get("adr") and alt.get("adr") != adr.hex():
            kp = str(k_pub or "").lower()
            _weiter_setzen(alt["adr"], adr.hex(), gid.hex(), kp if len(kp) == 130 and kp.startswith("04") else "", K.b64u(roh))
        if alt and alt.get("adr") and alt.get("adr") != adr.hex():
            kp = str(k_pub or "").lower()
            knr = _mit_p(K.sicherheitsnummer(adr.hex(), kp)) if len(kp) == 130 and kp.startswith("04") else "Kurier " + adr.hex()[:8] + "…"
            hinweis_admin("info", "Gerät hat den Kurier gewechselt",
                          "Gerät %s… ist jetzt mit einem anderen Kurier verbunden: %s. Seine Kontakte schicken bis zum neuen Kontakt-Code noch an den alten Kurier." % (gid.hex()[:8], knr),
                          "wechsel-kurier-%s-%s" % (gid.hex(), adr.hex()))
        akt = _json_einst("aktivierung")
        if gid.hex() not in akt:
            akt[gid.hex()] = heute()
            _einst("aktivierung", json.dumps(akt))
            _log("Handy %s AKTIVIERT (Tag %d)" % (gid.hex(), heute()))
            _rueck_ev(["akt", gid.hex(), heute()])
        _lizenz_start(gid.hex(), True)
        _log("Handy %s ist jetzt mit Kurier %s... verbunden%s" % (gid.hex(), adr.hex()[:8], " (Umzug)" if alt else ""))
        if auto_knr:
            _log("Handy %s: Tippfehler in der Reservierung (%s... statt %s...) - selbst freigegeben" % (gid.hex(), auto_knr[:9], res[:9]))
            hinweis_admin("ok", "Automatisch freigegeben",
                          "Gerät %s…: reserviert für %s – verbunden mit %s. Nur %s Ziffern anders, darum selbst freigegeben (Tippfehler). Die Werkstatt übernimmt die neue Nummer."
                          % (gid.hex()[:8], _mit_p(res), _mit_p(auto_knr), sum(1 for x, y in zip(res.replace(" ", ""), auto_knr.replace(" ", "")) if x != y)), "auto-%s-%s" % (gid.hex(), adr.hex()))
            _rueck_ev(["falsch", gid.hex(), adr.hex(), auto_knr, heute(), "auto"])
        _andere_loesen(gid.hex(), adr.hex())
        return {"ok": True, "gid": gid.hex(), "umzug": bool(alt)}


def holen(adr, geheim):
    with _sperre:
        if not _adr_pruefen(adr, geheim):
            return {"ok": False, "fehler": "Adresse und Geheimnis passen nicht."}
        gids = _gids_von(adr)
        if not gids:
            return {"ok": False, "fehler": "Mit diesem OFFK3Y ist noch kein OFFK3Y-Gerät verbunden.", "gebunden": False}
        gid = gids[0]
        b = _bindung_get(gid)
        if b and b.get("gesperrt"):
            return {"ok": False, "fehler": "Dieses OFFK3Y-Gerät ist als verloren gemeldet – keine Tagescodes mehr.", "gebunden": True, "gesperrt": True}
        res = _json_einst("reserviert").get(gid)
        if res and K.nummer_normal(res):
            e = _json_einst("res_nummer").get(gid) or []
            if not e or e[0] != adr or res not in e[1:]:
                return {"ok": False, "fehler": RESERVIERT_TEXT, "gebunden": True, "reserviert": True}
        elif res and res != adr:
            return {"ok": False, "fehler": RESERVIERT_TEXT, "gebunden": True, "reserviert": True}
        _lizenz_start(gid, True)
        bis, _akt = _ende(gid)
        u = _umschlag_get(gid)
        if _frist_vorbei(gid):
            return {"ok": False, "fehler": "Die Verlängerung wartet auf Freischaltung – die Frist ist abgelaufen. Bitte beim Verkäufer melden.",
                    "gebunden": True, "abgelaufen": True}
        if bis is not None and int(bis) < heute():
            return {"ok": False, "fehler": "Die Laufzeit dieses OFFK3Y-Geräts ist am %s abgelaufen. Zum Weiterbenutzen: auf „OFFK3Y“ tippen → Ich → „Laufzeit aufladen“ und den Aufladecode eingeben." % _datum(bis),
                    "gebunden": True, "bis": bis, "abgelaufen": True}
        if (not u or u[0] != heute()) and _vorrat_aktivieren():
            u = _umschlag_get(gid)
        if not u or u[0] != heute():
            return {"ok": False, "fehler": "Für heute liegt noch kein Tagescode bereit – der tägliche Abgleich mit dem Server läuft noch (meist 5–10 Minuten). Bitte gleich nochmal versuchen.", "gebunden": True, "bis": bis}
        code = "QRTD." + K.b64u(heute().to_bytes(4, "big") + K.von_b64u(u[1]))
        if bis is not None:
            code += "|B%d" % int(bis)
        code += "|V" + "".join(g[:8] for g in _verlorene()[:300])
        code += "|A" + "".join(g[:8] for g in _abgelaufene()[:300])
        tdva = _einst("tdva_block") or ""
        if tdva:
            code += "|W" + tdva
        _abgeholt_merken(gid)
        _GEHOLT[gid] = (heute(), u[1])
        return {"ok": True, "code": code, "tag": heute(), "gid": gid, "bis": bis,
                "bis_text": _datum(bis) if bis is not None else ""}

def verloren(adr, geheim, nachweis=""):
    with _sperre:
        if not _adr_pruefen(adr, geheim):
            return {"ok": False, "fehler": "Adresse und Geheimnis passen nicht."}
        gids = _gids_von(adr)
        if not gids:
            return {"ok": False, "fehler": "Mit diesem OFFK3Y ist kein OFFK3Y-Gerät verbunden."}
        runde = {}
        for g in gids:
            b = _bindung_get(g)
            b["gesperrt"] = True
            _bindung_setzen(g, b)
            runde[g] = int(b.get("freigabe") or 0)
        _log("NOT-AUS fuer %s (Kurier %s... meldet Handy verloren)" % (", ".join(gids), adr[:8]))
        for g in gids:
            nw = str(nachweis or "")
            _rueck_ev(["verloren", g, heute()] + ([nw] if 0 < len(nw) <= 4000 and re.fullmatch(r"[A-Za-z0-9_-]+", nw) else []))


            hinweis_admin("rot", "Gerät verloren gemeldet", "Ein Gerät wurde als verloren gemeldet und ist gesperrt. Einzelheiten in der Werkstatt.",
                          "verloren-%s-%d" % (g, runde[g]))
        return {"ok": True, "gesperrt": gids}


def stand(adr=None, geheim=None):
    with _sperre:
        tag_u, n_u, n_r, n_b = _zaehlen()
        st = {"tag": heute(), "paket_heute": _paket_tag(tag_u) == heute()}
        if adr and not _adr_pruefen(adr, geheim):
            return {**st, "fehler": "Adresse und Geheimnis passen nicht."}
        if adr:
            gids = _gids_von(adr)
            b = _bindung_get(gids[0]) if gids else None
            u = _umschlag_get(gids[0]) if gids else None
            if gids and not (b and b.get("gesperrt")):
                _lizenz_start(gids[0], True)
            bis, akt = _ende(gids[0]) if gids else (None, None)
            st["mein_handy"] = {"gebunden": bool(gids), "gesperrt": bool(b and b.get("gesperrt")),
                                "umschlag_da": bool(u and u[0] == heute()), "bis": bis,
                                "bis_text": _datum(bis) if bis is not None else "",
                                "rest_tage": (int(bis) - heute()) if bis is not None else None,
                                "aktiviert": _datum(akt) if akt is not None else ""}
        return st


push_fn = None
kuriere_fn = None
kuriere_seit_fn = None
fahrt_fn = None
volumen_arten_fn = None
volumen_fn = None
VOLUMEN_GB = float(os.environ.get("QRK_VOLUMEN_GB", "5"))
HINWEISE_JE_FACH = 60
ERINNERN_TAGE = (14, 3, 1)
UHR_PAKET, UHR_ERINNERN = 9, 10
RUECK_STILL_STUNDEN = 26
RUECK_STILL_KLEIN_STUNDEN = 4 * 24
CODES_WENIG = 5
_versuche = {}


def _berlin_stunde():
    try:
        from zoneinfo import ZoneInfo
        return datetime.datetime.now(ZoneInfo("Europe/Berlin")).hour
    except Exception:
        return (datetime.datetime.utcnow().hour + 2) % 24
def _hinweis(adr, art, stufe, titel, text, schluessel=None, ziel=None, nachr_nr=None, laut=True, extra=None):

    if not adr:
        return False
    with _sperre:
        if schluessel:
            ks = _json_einst("hinweis_keys")
            if schluessel in ks:
                return False
            ks[schluessel] = int(time.time())
            grenze = time.time() - 14 * 86400
            _einst("hinweis_keys", json.dumps({k: v for k, v in ks.items() if v > grenze}))
        nr = int(_einst("hinweis_nr") or 0) + 1
        _einst("hinweis_nr", str(nr))
        H = _json_einst("hinweise")
        liste = H.get(adr, [])
        e = {"id": nr, "a": art, "s": stufe, "ti": str(titel)[:80], "tx": str(text)[:400], "t": int(time.time() * 1000)}
        if ziel:
            e["z"] = str(ziel)[:32]
        if nachr_nr is not None:
            e["n"] = int(nachr_nr)
        for k, v in (extra or {}).items():
            if k in ("c", "i", "e", "w", "ci", "b"):
                e[k] = str(v)[:6000]
            elif k in ("k", "d"):
                e[k] = str(v)[:16]
            elif k in ("m", "r", "st"):
                e[k] = int(v)
        liste.append(e)
        H[adr] = liste[-HINWEISE_JE_FACH:]
        _einst("hinweise", json.dumps(H))
    if push_fn and laut:
        try:
            push_fn(adr)
        except Exception:
            pass
    return True


TRESOR_VERSUCHE = 10


TRESOR_WARTEN = {3: 30, 5: 120, 7: 900, 9: 3600}


def _tresor_test_ohne_warten():
    return not os.environ.get("DATABASE_URL") and os.environ.get("TRESOR_TEST_OHNE_WARTEN") == "1"


def _umg_zahl(name, vorgabe):
    try:
        return int(str(os.environ.get(name, "") or vorgabe).strip())
    except ValueError:
        return vorgabe
TRESORE_MAX = _umg_zahl("TRESORE_MAX", 20000)


TRESORE_FREMD_MAX = _umg_zahl("TRESORE_FREMD_MAX", 2000)
TRESOR_FREMD_TAGE = 90
TRESOR_ABLAUF_TAGE = _umg_zahl("TRESOR_ABLAUF_TAGE", 365)
bekannt_fn = None
steckbrief_fn = None
def _tresore():
    return _json_einst("tresore")

def _tr_bekannt(adr):

    try:
        if bekannt_fn and bekannt_fn(adr):
            return True
    except Exception:
        pass
    return bool(_gids_von(adr))


def _tresore_ablauf():

    if not bekannt_fn or not (kuriere_fn and kuriere_fn()):
        return
    t = _tresore()
    h0, weg = heute(), []
    for adr, e in t.items():
        if not isinstance(e, dict):
            continue
        zuletzt = max(int(e.get("t") or 0) // 86400, int(e.get("o") or 0))
        if h0 - zuletzt > (TRESOR_FREMD_TAGE if e.get("u") else TRESOR_ABLAUF_TAGE) and not _tr_bekannt(adr):
            weg.append(adr)
    if weg:
        for adr in weg:
            t.pop(adr, None)
        _einst("tresore", json.dumps(t))
        _log("Tresor: %d unbenutzte Eintraege abgelaufen" % len(weg))
        print("  A1: %d unbenutzte Tresor-Eintraege abgelaufen" % len(weg), flush=True)


_TR_PFEFFER = _ableiten(b"OFFK3Y tresor pfeffer v2|", _RUHE_ENV) if _RUHE_NEU else None
_TR_PF_ALT = {"k": None}
_TR_DIREKT = "x" if _RUHE_NEU else "p"
_TR_HUELLE = "y" if _RUHE_NEU else "q"
_TR_ZU_VOR = "P2:" if _RUHE_NEU else "P1:"

def _tr_hmac(pf, was, roh):
    return hmac.new(pf, was + roh, hashlib.sha256).hexdigest()
def _tr_h(roh):

    if _TR_PFEFFER:
        return _TR_DIREKT + _tr_hmac(_TR_PFEFFER, b"pruef|", roh)
    return hashlib.sha256(roh).hexdigest()


def _tr_q(alt_hex):

    return _TR_HUELLE + _tr_hmac(_TR_PFEFFER, b"alt|", bytes.fromhex(alt_hex))


def _tr_z(form, alt_hex):

    return "z" + form + _tr_hmac(_TR_PFEFFER, b"um|" + form.encode(), bytes.fromhex(alt_hex))


def _tr_alt_wert(form, pf, roh):

    return _tr_hmac(pf, b"pruef|", roh) if form == "p" else _tr_hmac(pf, b"alt|", hashlib.sha256(roh).digest())


def _tr_gleich(roh, gespeichert):

    if not gespeichert:
        return False
    c = gespeichert[:1]
    if _RUHE_NEU:
        pa = _TR_PF_ALT["k"]
        if c == "x":
            return bool(_TR_PFEFFER) and hmac.compare_digest(_tr_h(roh), gespeichert)
        if c == "y":
            return bool(_TR_PFEFFER) and hmac.compare_digest(_tr_q(hashlib.sha256(roh).hexdigest()), gespeichert)
        if c == "z":
            f = gespeichert[1:2]
            return bool(_TR_PFEFFER and pa) and f in ("p", "q") and hmac.compare_digest(_tr_z(f, _tr_alt_wert(f, pa, roh)), gespeichert)
        if c in ("p", "q"):
            return bool(pa) and hmac.compare_digest(c + _tr_alt_wert(c, pa, roh), gespeichert)
    else:
        if c == "p":
            return bool(_TR_PFEFFER) and hmac.compare_digest(_tr_h(roh), gespeichert)
        if c == "q":
            return bool(_TR_PFEFFER) and hmac.compare_digest(_tr_q(hashlib.sha256(roh).hexdigest()), gespeichert)
        if c in ("x", "y", "z"):
            return False
    return hmac.compare_digest(hashlib.sha256(roh).hexdigest(), gespeichert)


def _tr_ist_aktuell(v):

    return str(v or "").startswith(_TR_DIREKT)


def _tr_alt(v):
    return isinstance(v, str) and len(v) == 64 and all(c in "0123456789abcdef" for c in v)

def _tresore_umstellen():

    if not _TR_PFEFFER or _RUHE_FEHLER["t"]:
        return
    pa = _TR_PF_ALT["k"] if _RUHE_NEU else None
    with _sperre:
        t = _tresore()
        n, rest_alt = 0, 0
        for adr, e in t.items():
            if not isinstance(e, dict):
                continue
            anders = False
            for k in ("a", "w", "n"):
                v = e.get(k)
                if _tr_alt(v):
                    e[k] = _tr_q(v)
                    anders = True
                elif _RUHE_NEU and isinstance(v, str) and v[:1] in ("p", "q") and _tr_alt(v[1:]):
                    if pa:
                        e[k] = _tr_z(v[:1], v[1:])
                        anders = True
                    else:
                        rest_alt += 1
            for k in ("s", "np"):
                v = e.get(k)
                if not isinstance(v, str) or not v or v.startswith(_TR_ZU_VOR):
                    continue
                if v.startswith("P1:") and _RUHE_NEU and not pa:
                    rest_alt += 1
                    continue
                if v.startswith("P1:") and not _RUHE_NEU:
                    continue
                try:
                    e[k] = _tr_zu(_tr_auf(v))
                    anders = True
                except Exception:
                    pass
            n += anders
        if n:
            _einst("tresore", json.dumps(t))
            _log("Tresor: %d alte Eintraege mit Pfeffer umgestellt (A-neu-7/R-S1)" % n)
            print("  A-neu-7/R-S1: %d alte Tresor-Eintraege mit Pfeffer umgestellt" % n, flush=True)
        if rest_alt:
            _log("R-S1: %d Tresor-Werte unter dem alten Pfeffer, alter Pfeffer-Wert fehlt" % rest_alt)
        if _RUHE_NEU and _einst("tr_pfeffer_alt") and not any(
                isinstance(e, dict) and (any(str(e.get(k) or "")[:1] in ("p", "q", "z") for k in ("a", "w", "n"))
                                         or any(str(e.get(k) or "").startswith("P1:") for k in ("s", "np"))) for e in t.values()):
            _einst("tr_pfeffer_alt", "")
            _TR_PF_ALT["k"] = None
            _log("R-S1: alter Pfeffer-Wert geloescht (keine alten Eintraege mehr)")

def _tr_strom(pf, nonce, n):
    return b"".join(hmac.new(pf, b"haelfte|" + nonce + bytes([i]), hashlib.sha256).digest() for i in range(n // 32 + 1))


def _tr_zu(s):

    if not _TR_PFEFFER:
        return s
    nonce = os.urandom(16)
    roh = s.encode("ascii")
    return _TR_ZU_VOR + K.b64u(nonce + bytes(x ^ y for x, y in zip(roh, _tr_strom(_TR_PFEFFER, nonce, len(roh)))))


def _tr_auf(s):

    s = str(s)
    if s.startswith("P2:"):
        pf = _TR_PFEFFER if _RUHE_NEU else None
    elif s.startswith("P1:"):
        pf = _TR_PF_ALT["k"] if _RUHE_NEU else _TR_PFEFFER
    else:
        return s
    if not pf:
        raise RuntimeError("Tresor-Haelfte: passender Pfeffer fehlt")
    b = K.von_b64u(s[3:])
    nonce, ct = b[:16], b[16:]
    return bytes(x ^ y for x, y in zip(ct, _tr_strom(pf, nonce, len(ct)))).decode("ascii")


def tresor_anlegen(adr, geheim, a, w, haelfte, ch=False):
    with _sperre:
        if _RUHE_FEHLER["t"]:
            return {"ok": False, "server_fehler": True, "fehler": RUHE_FEHLER_TEXT}
        if not _adr_pruefen(adr, geheim):
            return {"ok": False, "fehler": "Adresse und Geheimnis passen nicht."}
        ok = lambda x: isinstance(x, str) and len(x) == 64 and all(c in "0123456789abcdef" for c in x)
        if not ok(a) or (w and not ok(w)) or not isinstance(haelfte, str) or not 40 <= len(haelfte) <= 60:
            return {"ok": False, "fehler": "Tresor-Daten ungueltig."}
        t = _tresore()
        if isinstance(t.get(adr), dict) and (ch or t[adr].get("ch")) and _ch_zu(t[adr]):
            return {"ok": False, "zu": True, "fehler": CODEHAUS_TEXT}
        bek = _tr_bekannt(adr)
        if adr not in t and len(t) >= TRESORE_MAX:
            return {"ok": False, "fehler": "Der Server ist gerade sehr voll – bitte später nochmal."}
        if adr not in t and not bek and sum(1 for x in t.values() if isinstance(x, dict) and x.get("u")) >= TRESORE_FREMD_MAX:

            return {"ok": False, "fehler": "Der Server ist gerade sehr voll – bitte später nochmal."}
        t[adr] = {"a": _tr_h(bytes.fromhex(a)), "w": _tr_h(bytes.fromhex(w)) if w else "",
                  "s": _tr_zu(haelfte), "f": 0, "t": int(time.time())}
        if not bek:
            t[adr]["u"] = 1
        if ch:
            t[adr]["ch"] = 1
        _einst("tresore", json.dumps(t))
        return {"ok": True}


def tresor_oeffnen(adr, geheim, a, w, ch=False):
    haus = "gut"
    if ch or (_tresore().get(adr) or {}).get("ch"):
        haus = codehaus_lage() if _adr_pruefen(adr, geheim) else "gut"
        ch = True
    with _sperre:
        if _RUHE_FEHLER["t"]:
            return {"ok": False, "server_fehler": True, "fehler": RUHE_FEHLER_TEXT}
        if not _adr_pruefen(adr, geheim):
            return {"ok": False, "fehler": "Adresse und Geheimnis passen nicht."}
        t = _tresore()
        e = t.get(adr)
        if not e:
            return {"ok": False, "weg": True, "fehler": "Kein Tresor (mehr) vorhanden."}
        jetzt = time.time()


        try:
            nf = bool(a) and bool(e.get("n")) and _tr_gleich(bytes.fromhex(a), e["n"])
        except ValueError:
            nf = False
        if nf:
            t.pop(adr, None)
            _einst("tresore", json.dumps(t))

            try:
                p = _tr_auf(e.get("np") or "")
            except Exception:
                p = ""
            return {"ok": False, "weg": True, "notfall": True, "p": p}
        if ch and (haus != "gut" or _ch_zu(e)):
            return {"ok": False, "zu": haus == "zu" or _ch_zu(e), "haus": True, "fehler": CODEHAUS_TEXT}
        if jetzt < float(e.get("z") or 0):
            return {"ok": False, "warte": int(float(e["z"]) - jetzt) + 1, "rest": TRESOR_VERSUCHE - int(e.get("f") or 0)}
        try:
            ta = bool(a) and _tr_gleich(bytes.fromhex(a), e["a"])
            tw = not ta and bool(w) and bool(e.get("w")) and _tr_gleich(bytes.fromhex(w), e["w"])
        except ValueError:
            ta = tw = False
        treffer = ta or tw
        if treffer:
            e["f"] = 0
            e.pop("z", None); e.pop("fh", None)
            e["o"] = heute()
            if e.get("u") and _tr_bekannt(adr):
                e.pop("u", None)
            if ch:
                e["ch"] = 1
            s_klar = _tr_auf(e["s"])
            if _TR_PFEFFER:

                if ta and not _tr_ist_aktuell(e.get("a")):
                    e["a"] = _tr_h(bytes.fromhex(a))
                if tw and not _tr_ist_aktuell(e.get("w")):
                    e["w"] = _tr_h(bytes.fromhex(w))
                if not str(e["s"]).startswith(_TR_ZU_VOR):
                    e["s"] = _tr_zu(s_klar)
            _einst("tresore", json.dumps(t))
            return {"ok": True, "s": s_klar}

        fh = hashlib.sha256(("a:" + a if a else "w:" + (w or "")).encode()).hexdigest()[:20]
        schon = [x for x in (e.get("fh") or []) if isinstance(x, str)]
        if fh in schon:
            return {"ok": False, "rest": TRESOR_VERSUCHE - int(e.get("f") or 0)}
        e["fh"] = (schon + [fh])[-12:]
        e["f"] = int(e.get("f") or 0) + 1
        if e["f"] in TRESOR_WARTEN and not _tresor_test_ohne_warten():
            e["z"] = jetzt + TRESOR_WARTEN[e["f"]]
        if e["f"] >= TRESOR_VERSUCHE:
            t.pop(adr, None)
            _einst("tresore", json.dumps(t))
            _log("Tresor %s... nach %d Fehlversuchen vernichtet" % (adr[:8], TRESOR_VERSUCHE))
            return {"ok": False, "weg": True, "rest": 0}
        _einst("tresore", json.dumps(t))
        r = {"ok": False, "rest": TRESOR_VERSUCHE - e["f"]}
        if e.get("z") and float(e["z"]) > jetzt:
            r["warte"] = int(float(e["z"]) - jetzt) + 1
        return r
def tresor_notfall(adr, geheim, n, p=""):

    with _sperre:
        if _RUHE_FEHLER["t"]:
            return {"ok": False, "server_fehler": True, "fehler": RUHE_FEHLER_TEXT}
        if not _adr_pruefen(adr, geheim):
            return {"ok": False, "fehler": "Adresse und Geheimnis passen nicht."}
        if n and not (isinstance(n, str) and len(n) == 64 and all(c in "0123456789abcdef" for c in n)):
            return {"ok": False, "fehler": "Notfall-Code ungueltig."}
        if p and not (isinstance(p, str) and len(p) == 64 and all(c in "0123456789abcdef" for c in p)):
            return {"ok": False, "fehler": "Notfall-Code ungueltig."}
        t = _tresore()
        e = t.get(adr)
        if not e:
            return {"ok": False, "fehler": "Kein Tresor vorhanden."}
        if n:
            if _tr_gleich(bytes.fromhex(n), e.get("a")):
                return {"ok": False, "fehler": "Der Notfall-Code darf nicht der Kurz-Code sein."}
            e["n"] = _tr_h(bytes.fromhex(n))
            if p:
                e["np"] = _tr_zu(p)
            else:
                e.pop("np", None)
        else:
            e.pop("n", None)
            e.pop("np", None)
        _einst("tresore", json.dumps(t))
        return {"ok": True}


def tresor_weg(adr, geheim):
    with _sperre:
        if _RUHE_FEHLER["t"]:
            return {"ok": False, "server_fehler": True, "fehler": RUHE_FEHLER_TEXT}
        if not _adr_pruefen(adr, geheim):
            return {"ok": False, "fehler": "Adresse und Geheimnis passen nicht."}
        t = _tresore()
        if t.pop(adr, None) is not None:
            _einst("tresore", json.dumps(t))
        return {"ok": True}


CODEHAUS_URL = "https://offk3y.github.io/app/"
CODEHAUS_WS = "BMNRDhpmtGuA-IdfqRfDyZlI5jg6M-IUqLnIdpYR-1vE47nr3ROSIXg8IBSTR8Jb0o677lsjIulzV-3cTZjT_vY"
CODEHAUS_SIEGEL_DATEI = os.path.join(os.path.dirname(os.path.abspath(__file__)), "web", "siegel.txt")
CODEHAUS_TAKT_S = 30
CODEHAUS_TEXT = "Wir prüfen gerade das Programm von OFFK3Y. Deine Chats bleiben so lange verschlossen."
_ch_sperre = threading.Lock()
_ch = {"ab": 0.0, "lage": "unklar"}


class _KeinUmweg(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *a, **k):
        return None


def _ch_holen(datei):

    try:
        with urllib.request.build_opener(_KeinUmweg).open(urllib.request.Request(CODEHAUS_URL + datei, headers={"User-Agent": "Mozilla/5.0", "Cache-Control": "no-cache"}), timeout=8) as a:
            return (a.read(3_000_000), "javascript" in (a.headers.get("Content-Type") or "").lower()) if a.status == 200 else None
    except Exception:
        return None


def _ch_siegel(roh):

    try:
        kopf, sig, inhalt = roh.split(b"\n", 2)
        v = re.fullmatch(r"v (v(\d{6,18}))", inhalt.split(b"\n", 1)[0].decode("ascii"))
        if kopf != b"OFFK3Y-SIEGEL 2" or not sig.startswith(b"sig ") or not v:
            return None
        text = "OKKS2|" + hashlib.sha256(inhalt).hexdigest() + "|" + v.group(1)
        if not K.ecdsa_pruefen(K.von_b64u(CODEHAUS_WS), text.encode(), K.von_b64u(sig[4:].decode("ascii").strip())):
            return None
        m = re.search(rb"(?m)^([0-9a-f]{64}) sw\.js$", inhalt)
        return (int(v.group(2)), m.group(1).decode()) if m else None
    except Exception:
        return None


def _ch_stand():
    d = _json_einst("codehaus")
    return {"gut": list(d.get("gut") or []), "fremd": dict(d.get("fremd") or {}), "vorfall": int(d.get("vorfall") or 0)}


def _ch_lernen(d, siegel):

    if not siegel or (siegel[1] in d["gut"] and siegel[1] not in d["fremd"]):
        return False
    d["gut"] = ([h for h in d["gut"] if h != siegel[1]] + [siegel[1]])[-60:]
    d["fremd"].pop(siegel[1], None)
    return True


def _ch_ansehen():
    a, b = _ch_holen("sw.js"), _ch_holen("sw.js?x=" + os.urandom(6).hex())
    summen = [hashlib.sha256(x[0]).hexdigest() for x in (a, b) if x and x[1]]
    st = _ch_stand()
    s = _ch_holen("siegel.txt?x=" + os.urandom(6).hex()) if st["fremd"] or any(h not in st["gut"] for h in summen) else None
    dort = _ch_siegel(s[0]) if s else None
    try:
        with open(CODEHAUS_SIEGEL_DATEI, "rb") as f:
            hier = _ch_siegel(f.read())
    except OSError:
        hier = None
    neu_fremd = []
    with _sperre:
        d = _ch_stand()
        anders = [_ch_lernen(d, x) for x in (dort, hier)]
        for h in summen:
            if h not in d["gut"] and h not in d["fremd"]:
                d["fremd"][h] = int(time.time())
                neu_fremd.append(h)
        if d["fremd"] and not neu_fremd and len(summen) == 2 and dort and set(summen) == {dort[1]} and dort[0] > max(d["fremd"].values()):
            d["vorfall"], d["fremd"], anders = int(time.time()), {}, [True]
        if any(anders) or neu_fremd:
            _einst("codehaus", json.dumps(d))
        zu = bool(d["fremd"])
    if neu_fremd:
        _log("CODE-HAUS: fremde sw.js %s - alle iPhone-Haelften gesperrt" % neu_fremd[0][:12])
        hinweis_admin("rot", "Fremdes Programm im Code-Haus", "Im Code-Haus liegt ein Programm ohne Unterschrift des Offline-Servers. Alle iPhone-Tresore sind gesperrt. "
                      "GitHub-Konto prüfen, danach eine neue Fassung unterschreiben.", "codehaus-fremd-" + neu_fremd[0][:12])
    return "zu" if zu else ("gut" if len(summen) == 2 else "unklar")


def codehaus_lage():

    da = time.monotonic()
    with _ch_sperre:
        if _ch["ab"] < da:
            ab = time.monotonic()
            _ch["lage"] = _ch_ansehen()
            _ch["ab"] = ab
        return _ch["lage"]


def codehaus_waechter():

    def lauf():
        while True:
            try:
                codehaus_lage()
            except Exception as e:
                _log("Code-Haus-Pruefung: %s" % type(e).__name__)
            time.sleep(CODEHAUS_TAKT_S)
    threading.Thread(target=lauf, daemon=True).start()


def _ch_zu(e):
    d = _ch_stand()
    return bool(d["fremd"]) or int(e.get("t") or 0) <= d["vorfall"] or bool(e.get("zu") and e["zu"] not in d["gut"])

def anteil_gesperrt(adr):

    e = _json_einst("anteile").get(adr)
    if not e:
        e = _tresore().get(adr)
        if not (isinstance(e, dict) and e.get("ch")):
            return False
    return _ch_zu(e)

def anteil_anlegen(adr, geheim, s):
    if not _adr_pruefen(adr, geheim):
        return {"ok": False, "fehler": "Adresse und Geheimnis passen nicht."}
    if not isinstance(s, str) or not 40 <= len(s) <= 60 or not s.isascii():
        return {"ok": False, "fehler": "Tresor-Daten ungueltig."}
    lage = codehaus_lage()
    if lage != "gut":
        return {"ok": False, "zu": lage == "zu", "warte": lage != "zu", "fehler": CODEHAUS_TEXT}
    with _sperre:
        if _RUHE_FEHLER["t"]:
            return {"ok": False, "server_fehler": True, "fehler": RUHE_FEHLER_TEXT}
        m = _json_einst("anteile")
        if adr in m and _ch_zu(m[adr]):
            return {"ok": False, "zu": True, "fehler": CODEHAUS_TEXT}
        bek = _tr_bekannt(adr)
        if adr not in m and (len(m) >= TRESORE_MAX or (not bek and sum(1 for x in m.values() if x.get("u")) >= TRESORE_FREMD_MAX)):
            return {"ok": False, "fehler": "Der Server ist gerade sehr voll – bitte später nochmal."}
        m[adr] = {"s": _tr_zu(s), "t": max(int(time.time()), _ch_stand()["vorfall"] + 1), "o": heute()}
        if not bek:
            m[adr]["u"] = 1
        _einst("anteile", json.dumps(m))
    return {"ok": True}


def anteil_holen(adr, geheim):
    if not _adr_pruefen(adr, geheim):
        return {"ok": False, "fehler": "Adresse und Geheimnis passen nicht."}
    if adr not in _json_einst("anteile"):
        return {"ok": False, "weg": True, "fehler": "Kein Tresor (mehr) vorhanden."}
    lage = codehaus_lage()
    with _sperre:
        if _RUHE_FEHLER["t"]:
            return {"ok": False, "server_fehler": True, "fehler": RUHE_FEHLER_TEXT}
        m = _json_einst("anteile")
        e = m.get(adr)
        if not e:
            return {"ok": False, "weg": True, "fehler": "Kein Tresor (mehr) vorhanden."}
        if lage == "zu" or _ch_zu(e):
            return {"ok": False, "zu": True, "fehler": CODEHAUS_TEXT}
        if lage != "gut":
            return {"ok": False, "warte": True, "fehler": CODEHAUS_TEXT}
        neu = dict(e, o=heute())
        if neu.get("u") and _tr_bekannt(adr):
            neu.pop("u")
        if neu != e:
            m[adr] = neu
            _einst("anteile", json.dumps(m))
        return {"ok": True, "s": _tr_auf(e["s"])}


def anteil_alarm(adr, geheim, h):

    if not _adr_pruefen(adr, geheim) or not (isinstance(h, str) and re.fullmatch(r"[0-9a-f]{64}", h)):
        return {"ok": False, "fehler": "Adresse und Geheimnis passen nicht."}
    codehaus_lage()
    with _sperre:
        if h in _ch_stand()["gut"]:
            return {"ok": True, "echt": True}
        da = False
        for name in ("anteile", "tresore"):
            m = _json_einst(name)
            if adr in m:
                da = True
                if m[adr].get("zu") != h:
                    m[adr].update({"zu": h, "ch": 1} if name == "tresore" else {"zu": h})
                    _einst(name, json.dumps(m))
    if da:
        hinweis_admin("rot", "Fremdes Programm auf einem iPhone", "Ein iPhone hat ein Programm ohne Unterschrift des Offline-Servers bekommen. Sein Tresor ist gesperrt. "
                      "GitHub-Konto prüfen.", "codehaus-geraet-" + h[:12])
    return {"ok": True, "echt": False}


def anteil_weg(adr, geheim):
    if not _adr_pruefen(adr, geheim):
        return {"ok": False, "fehler": "Adresse und Geheimnis passen nicht."}
    with _sperre:
        m = _json_einst("anteile")
        if adr in m:
            if _ch_zu(m[adr]):
                return {"ok": False, "zu": True, "fehler": CODEHAUS_TEXT}
            m.pop(adr)
            _einst("anteile", json.dumps(m))
    return {"ok": True}


def _anteile_ablauf():

    if not bekannt_fn or not (kuriere_fn and kuriere_fn()):
        return
    with _sperre:
        m = _json_einst("anteile")
        weg = [a for a, e in m.items() if heute() - int(e.get("o") or 0) > (TRESOR_FREMD_TAGE if e.get("u") else TRESOR_ABLAUF_TAGE) and not _tr_bekannt(a)]
        for a in weg:
            m.pop(a)
        if weg:
            _einst("anteile", json.dumps(m))


def kurier_verloren(roh):

    if len(roh) != 32 + 64:
        return {"ok": False, "fehler": "Das ist kein Verloren-Code."}
    gid, adr, zeit = roh[:8].hex(), roh[8:24].hex(), int.from_bytes(roh[24:32], "big")
    sig_pub = _register_get(gid)
    if not sig_pub:
        return {"ok": False, "fehler": "Dieses OFFK3Y-Gerät kennt der Server nicht."}
    if not K.ecdsa_pruefen(K.von_b64u(sig_pub), b"KV1" + roh[:32], roh[32:]):
        _log("Kurier-verloren ABGELEHNT (Unterschrift falsch) fuer Geraet %s" % gid)
        return {"ok": False, "fehler": "Unterschrift des OFFK3Y-Geräts stimmt nicht."}
    if abs(time.time() * 1000 - zeit) > 30 * 86400 * 1000:
        return {"ok": False, "fehler": "Der Code ist zu alt – am OFFK3Y-Gerät neu erzeugen."}


    b = _bindung_get(gid)
    eigen = bool(b and b.get("adr") == adr) or _json_einst("weiter").get(adr, {}).get("gid") == gid
    if not eigen:
        _log("Kurier-verloren ABGELEHNT (fremder Kurier) fuer Geraet %s" % gid)
        return {"ok": False, "fehler": "Dieser Kurier gehört nicht zu deinem OFFK3Y-Gerät."}
    with _sperre:
        m = _json_einst("kurier_weg")
        neu = adr not in m
        m[adr] = {"t": int(time.time()), "b": K.b64u(roh)}
        _einst("kurier_weg", json.dumps(m))
        t = _tresore()
        if t.pop(adr, None) is not None:
            _einst("tresore", json.dumps(t))
        t = _json_einst("anteile")
        if t.pop(adr, None) is not None:
            _einst("anteile", json.dumps(t))
    if neu:
        _log("Kurier %s... als verloren gemeldet (Geraet %s)" % (adr[:8], gid))
        hinweis_admin("info", "Kurier verloren gemeldet", "Ein OFFK3Y-Gerät hat seinen Kurier als verloren gemeldet. Der Kurier bekommt keine Post mehr und löscht sich, sobald er online ist.",
                      "kurier-weg-%s" % adr)
    return {"ok": True, "neu": neu}


_SPERRE = {"t": 0, "s": {}}


def _kurier_sperre_setzen(art_n, ziel):
    s = _json_einst("kurier_sperre")
    voll = any(ziel[4:16])
    schl = ("a:" + ziel.hex()) if voll else ("k:" + ziel[:4].hex())
    vorher = dict(s)
    if art_n == 4:
        s.setdefault(schl, heute())
    else:
        s.pop(schl, None)
        s.pop("k:" + ziel[:4].hex(), None)
    if s != vorher:
        _einst("kurier_sperre", json.dumps(s))
        _SPERRE["t"] = 0
        _log("Kurier %s %s" % (ziel[:4].hex(), "GESPERRT" if art_n == 4 else "entsperrt"))


def kurier_gesperrt(adr):

    if time.time() - _SPERRE["t"] > 60:
        _SPERRE["s"], _SPERRE["t"] = _json_einst("kurier_sperre"), time.time()
    s, adr = _SPERRE["s"], str(adr or "")
    return bool(s) and (("a:" + adr) in s or ("k:" + adr[:8]) in s)


SHOP_DH_FEST = "BNLMvwxwgGZQPDypx3_Yw3YtaVSVU0hiWh5mQBrUZhYStKRmp2pZ_OQqXT_3or-cDa7O2eWrh-XgMrhKEPQfsAA"
SHOP_SIG_FEST = "BI1zPL1rEMsuSk_dV4AEekJwzAt9A8d0xb8kaUZDQk1ur2xCGsemtE14OKWCacCbib8DGVBkOit9gyP4mBwx6oU"
SHOP_MAX = 300

SHOP_CODEC_SIG_FEST = "BOuCJES0tSAXV1qUxjYG0NzDI3Dd0yCBA9Tz4PNTsc-DLCATLsrpH2qgYt2ycUC9GEwippcfB-JI9xG9-WCF194"
SPERR_FRIST_MS = 48 * 3600 * 1000
BENUTZT_MAX = 20000
def _benutzte_ids():

    jetzt = int(time.time() * 1000)
    try:
        v = json.loads(_einst("shop_sperr_ids") or "{}")
    except ValueError:
        v = {}
    if isinstance(v, list):
        v = {str(x): jetzt + SPERR_FRIST_MS + 600000 for x in v}
    elif not isinstance(v, dict):
        v = {}
    aus = {}
    for k, bis in v.items():
        try:
            if int(bis) > jetzt:
                aus[str(k)] = int(bis)
        except (TypeError, ValueError):
            aus[str(k)] = jetzt + SPERR_FRIST_MS + 600000
    return aus


def _id_merken(benutzt, bid, t):

    jetzt = int(time.time() * 1000)
    benutzt[str(bid)] = max(int(t), jetzt) + SPERR_FRIST_MS + 600000
    if len(benutzt) > BENUTZT_MAX:
        benutzt = dict(sorted(benutzt.items(), key=lambda x: x[1])[-BENUTZT_MAX:])
    _einst("shop_sperr_ids", json.dumps(benutzt))


def shop_sperren(b, s):

    if not SHOP_CODEC_SIG_FEST:
        return {"ok": False, "fehler": "Sperren vom OFFK3Y-Gerät ist noch nicht eingerichtet."}
    try:
        b = str(b)[:1000]
        if not K.ecdsa_pruefen(K.von_b64u(SHOP_CODEC_SIG_FEST), ("OKSP1|" + b).encode(), K.von_b64u(str(s))):
            return {"ok": False, "fehler": "Unterschrift ungültig – nur dein Admin-OFFK3Y-Gerät darf sperren."}
        d = json.loads(b)
        t, bid, ziel = int(d.get("t") or 0), str(d.get("id") or ""), str(d.get("ziel") or "").lower()
    except Exception:
        return {"ok": False, "fehler": "Sperrbefehl beschädigt."}
    jetzt = int(time.time() * 1000)
    if d.get("art") not in ("sperren", "kurier") or not (0 < jetzt - t < SPERR_FRIST_MS or abs(jetzt - t) < 300000) or len(bid) < 8:
        return {"ok": False, "fehler": "Sperrbefehl abgelaufen – im OFFK3Y-Gerät neu erstellen."}
    with _sperre:
        benutzt = _benutzte_ids()
        if bid in benutzt:
            return {"ok": False, "fehler": "Dieser Sperrbefehl wurde schon ausgeführt."}
        if d.get("art") == "kurier":
            if not (ziel.startswith("k:") and len(ziel) == 34 and all(c in "0123456789abcdef" for c in ziel[2:])):
                return {"ok": False, "fehler": "Ziel unklar."}
            _kurier_sperre_setzen(4, bytes.fromhex(ziel[2:]))
            za = [x for x in _json_einst_liste("zu_admin") if int(x.get("t") or 0) > jetzt - 30 * 86400000]
            _einst("zu_admin", json.dumps((za + [{"b": b, "s": str(s)[:120], "t": jetzt}])[-100:]))
            _rueck_ev(["ksperre", ziel[2:], heute(), b, str(s)[:120]])
            _id_merken(benutzt, bid, t)
            _log("Admin-Codec: Kurier %s... gesperrt" % ziel[2:10])
            return {"ok": True, "kurier": ziel[2:10].upper()}
        alle = _alle_bindungen()
        if ziel.startswith("k:") and len(ziel) == 34:
            gids = [g for g, x in alle if (x.get("adr") or "") == ziel[2:]]
        elif ziel.startswith("n:") and 8 <= len(ziel) - 2 <= 16 and all(c in "0123456789abcdef" for c in ziel[2:]):
            n = ziel[2:]
            gids = [g for g, x in alle if g.startswith(n)] or [g for g, x in alle if (x.get("adr") or "").startswith(n)]
        else:
            return {"ok": False, "fehler": "Ziel unklar."}
        if not gids:
            return {"ok": False, "fehler": "Kein Gerät zu dieser Nummer gefunden."}
        if len(set(gids)) > 3:
            return {"ok": False, "fehler": "Nummer zu ungenau – bitte länger eingeben."}
        for g in set(gids):
            x = _bindung_get(g)
            if x:
                if not x.get("gesperrt"):
                    x["gesperrt"] = True
                    _bindung_setzen(g, x)
            else:
                _bindung_setzen(g, {"adr": None, "nr": 0, "gesperrt": True, "freigabe": 0})
            _log("NOT-AUS vom Admin-Codec fuer %s" % g)
            _rueck_ev(["csperre", g, heute(), b, str(s)[:120]])
        _id_merken(benutzt, bid, t)
    return {"ok": True, "gesperrt": sorted(g[:8].upper() for g in set(gids))}


KURIERE_STATUS_MAX = 2000


STATUS_NUR_WERKSTATT = True
faecher_weg_fn = None

def _werkstatt_kuriere_uebernehmen(liste, namen_blob):

    k8 = sorted(set(bytes(x).hex() for x in liste if len(bytes(x)) == 4))
    nb = bytes(namen_blob or b"")
    if len(nb) > 200000 or (nb and nb[:4] != b"BVP4"):
        nb = b""
    _einst("werkstatt_kuriere", json.dumps(k8))
    _einst("werkstatt_namen", K.b64u(nb) if nb else "")
    if not k8 or _einst("faecher_bereinigt") == "1" or not kuriere_fn or not faecher_weg_fn:
        return
    behalten = set(k8) | {str(b.get("adr") or "")[:8].lower() for g, b in _alle_bindungen() if b.get("adr")} | {str(_einst("admin_adr") or "")[:8].lower()}
    weg = [str(a) for a in (kuriere_fn() or {}) if str(a)[:8].lower() not in behalten]
    try:
        n = faecher_weg_fn(weg)
    except Exception as e:
        _log("Faecher-Bereinigung ging nicht: %s" % e)
        return
    P = _json_einst("kurier_pub")
    if any(a in P for a in weg):
        _einst("kurier_pub", json.dumps({a: p for a, p in P.items() if a not in set(weg)}))
    _einst("faecher_bereinigt", "1")
    _log("Faecher-Bereinigung (einmalig): %d Kuriere ohne Werkstatt-Eintrag aus der Liste genommen, %d bleiben" % (n, len(k8)))


def _status_kuriere():

    if not kuriere_fn:
        return []
    KA, geraet = _json_einst("kurier_ausweise"), {}
    for g, b in _alle_bindungen():
        if b.get("adr"):
            geraet[str(b["adr"]).lower()] = str(g)[:8]
    aus, nur = [], None
    if STATUS_NUR_WERKSTATT and _einst("werkstatt_kuriere"):
        nur = set(json.loads(_einst("werkstatt_kuriere") or "[]"))
    for a, tg in sorted((kuriere_fn() or {}).items(), key=lambda x: -int(x[1])):
        a = str(a).lower()
        if nur is not None and a[:8] not in nur:
            continue
        if len(aus) >= KURIERE_STATUS_MAX:
            break
        aus.append({"a": a, "au": str(KA.get(a) or ""), "d": max(0, heute() - int(tg)), "s": 1 if kurier_gesperrt(a) else 0,
                    "g": geraet.get(a, "")})
    return aus


NACHRICHT_TEXT_MAX = 8000
KN_INHALT_TAGE = 30


def shop_nachricht(b, s, k="", s2=""):

    if not SHOP_CODEC_SIG_FEST:
        return {"ok": False, "fehler": "Nachrichten vom OFFK3Y-Gerät sind noch nicht eingerichtet."}
    b = str(b)
    if len(b) > 600000:
        return {"ok": False, "fehler": "Nachricht zu groß – an so viele bitte aus der Offline-Werkstatt."}
    try:
        if not K.ecdsa_pruefen(K.von_b64u(SHOP_CODEC_SIG_FEST), ("OKSN1|" + b).encode(), K.von_b64u(str(s))):
            return {"ok": False, "fehler": "Unterschrift ungültig – nur dein Admin-OFFK3Y-Gerät darf das."}
        d = json.loads(b)
        t, bid = int(d.get("t") or 0), str(d.get("id") or "")
        e, c, r = str(d.get("e") or "").lower(), str(d.get("c") or ""), d.get("r") or []
        k, s2 = str(k or "")[:600], str(s2 or "")[:120]
        if not k or not K.ecdsa_pruefen(K.von_b64u(SHOP_CODEC_SIG_FEST), ("OKSN2|" + k).encode(), K.von_b64u(s2)):
            return {"ok": False, "fehler": "Bitte das Admin-OFFK3Y-Gerät aktualisieren – der unterschriebene Kopf fehlt."}
        kd = json.loads(k)
        if str(kd.get("id")) != bid or str(kd.get("e") or "").lower() != e or int(kd.get("t") or 0) != t or \
                str(kd.get("hc")) != K.b64u(hashlib.sha256(c.encode()).digest()):
            return {"ok": False, "fehler": "Nachricht beschädigt."}
    except Exception:
        return {"ok": False, "fehler": "Nachricht beschädigt."}
    jetzt = int(time.time() * 1000)
    if d.get("art") != "nachricht" or not (0 < jetzt - t < SPERR_FRIST_MS or abs(jetzt - t) < 300000) or not 8 <= len(bid) <= 32:
        return {"ok": False, "fehler": "Nachricht abgelaufen – im OFFK3Y-Gerät neu erstellen."}
    if not (len(e) == 130 and e.startswith("04") and all(x in "0123456789abcdef" for x in e)) or not 20 <= len(c) <= NACHRICHT_TEXT_MAX:
        return {"ok": False, "fehler": "Nachricht beschädigt."}
    if not isinstance(r, list) or not 1 <= len(r) <= KURIERE_STATUS_MAX:
        return {"ok": False, "fehler": "Empfänger fehlen."}
    an = []
    for x in r:
        if not (isinstance(x, list) and len(x) == 2):
            return {"ok": False, "fehler": "Empfänger beschädigt."}
        a, w = str(x[0]).lower(), str(x[1])
        if len(a) != 32 or any(ch not in "0123456789abcdef" for ch in a) or not 60 <= len(w) <= 120:
            return {"ok": False, "fehler": "Empfänger beschädigt."}
        an.append((a, w))
    with _sperre:
        benutzt = _benutzte_ids()
        if bid in benutzt:
            return {"ok": False, "fehler": "Diese Nachricht wurde schon verschickt."}
        _id_merken(benutzt, bid, t)
        inh = _json_einst("kn_inhalt")
        grenze = time.time() - KN_INHALT_TAGE * 86400
        inh = {k: v for k, v in inh.items() if v.get("t", 0) > grenze}
        inh[bid] = {"c": c, "k": k, "s2": s2, "t": int(time.time())}
        _einst("kn_inhalt", json.dumps(inh))
        H = _json_einst("hinweise")
        nr = int(_einst("hinweis_nr") or 0)
        for a, w in an:
            nr += 1
            H[a] = (H.get(a, []) + [{"id": nr, "a": "kn", "s": "info", "ti": "Nachricht von OFFK3Y", "tx": "", "t": int(time.time() * 1000),
                                       "e": e, "w": w, "ci": bid}])[-HINWEISE_JE_FACH:]
        _einst("hinweis_nr", str(nr))
        _einst("hinweise", json.dumps(H))
    _log("Admin-Codec: Nachricht an %d Kurier(e)" % len(an))
    if push_fn:
        for a, _w in an:
            try:
                push_fn(a)
            except Exception:
                pass
    return {"ok": True, "n": len(an)}


SHOP_BYTE = 3000000


def _shop_ablegen(art, b64_shop, mit_geraet=False):
    if not SHOP_DH_FEST or not b64_shop:
        return False
    try:
        roh = K.von_b64u(str(b64_shop))
    except Exception:
        return False
    if len(roh) < 101 or len(roh) > 12000 or roh[:4] not in (b"BVP3", b"BVP4"):
        return False
    L = _json_einst_liste("shop_eingang")
    nr = int(_einst("shop_nr") or 0) + 1
    _einst("shop_nr", str(nr))
    e = {"id": nr, "a": art, "t": int(time.time() * 1000), "c": K.b64u(roh)}
    if mit_geraet:
        e["g"] = 1
    L.append(e)
    L = _shop_kuerzen(L)
    _einst("shop_eingang", json.dumps(L))
    return any(x.get("id") == nr for x in L)


def _shop_kuerzen(L):

    groesse = sum(len(str(x.get("c") or "")) + 80 for x in L)
    while L and (len(L) > SHOP_MAX or groesse > SHOP_BYTE):
        i = next((j for j, x in enumerate(L) if not x.get("g")), 0)
        groesse -= len(str(L[i].get("c") or "")) + 80
        L.pop(i)
    return L


def shop_vorschlag(dh, sig, lesen=False, codec=None, codec_sig=None):


    if os.environ.get("SHOP_VORSCHLAG_OFFEN", "").strip() != "1":
        return {"ok": False, "fehler": "Schlüssel-Vorschlag ist abgeschaltet – zum Einrichten in Render SHOP_VORSCHLAG_OFFEN=1 setzen.", "zu": True}
    if lesen:
        return {"ok": True, "fest": bool(SHOP_DH_FEST), "vorschlag": _json_einst("shop_vorschlag"), "codec": _json_einst("shop_codec_vorschlag"),
                "codec_sig": _json_einst("shop_codec_sig_vorschlag"), "sperren_fest": bool(SHOP_CODEC_SIG_FEST)}
    if codec_sig:
        try:
            c = K.von_b64u(str(codec_sig)); K.pub_lesen(c)
        except Exception:
            return {"ok": False, "fehler": "Schlüssel ungültig."}
        if len(c) != 65:
            return {"ok": False, "fehler": "Schlüssel ungültig."}
        with _sperre:
            _einst("shop_codec_sig_vorschlag", json.dumps({"sig": K.b64u(c), "t": int(time.time() * 1000)}))
        return {"ok": True}
    if codec:
        try:
            c = K.von_b64u(str(codec)); K.pub_lesen(c)
        except Exception:
            return {"ok": False, "fehler": "Schlüssel ungültig."}
        if len(c) != 65:
            return {"ok": False, "fehler": "Schlüssel ungültig."}
        with _sperre:
            _einst("shop_codec_vorschlag", json.dumps({"dh": K.b64u(c), "t": int(time.time() * 1000)}))
        return {"ok": True}
    if SHOP_DH_FEST:
        return {"ok": True, "fest": True}
    try:
        a, b = K.von_b64u(str(dh)), K.von_b64u(str(sig))
        K.pub_lesen(a); K.pub_lesen(b)
    except Exception:
        return {"ok": False, "fehler": "Schlüssel ungültig."}
    if len(a) != 65 or len(b) != 65:
        return {"ok": False, "fehler": "Schlüssel ungültig."}
    with _sperre:
        _einst("shop_vorschlag", json.dumps({"dh": K.b64u(a), "sig": K.b64u(b), "t": int(time.time() * 1000)}))
    return {"ok": True, "fest": False}


def shop_rufen(was, t, ids, sig, d=None):

    if not SHOP_SIG_FEST:
        return {"ok": False, "fehler": "nicht eingerichtet"}
    try:
        t = int(t)
        ids = [int(x) for x in (ids or [])][:SHOP_MAX]
        s = K.von_b64u(str(sig))
    except Exception:
        return {"ok": False, "fehler": "ungültig"}
    jetzt = int(time.time() * 1000)
    d = str(d) if d is not None else ""
    if len(d) > 6000:
        return {"ok": False, "fehler": "zu lang"}
    text = "OKSH1|%s|%d|%s" % (was, t, ",".join(str(x) for x in ids)) + ("|" + d if d else "")
    if abs(jetzt - t) > 300000 or not K.ecdsa_pruefen(K.von_b64u(SHOP_SIG_FEST), text.encode(), s):
        return {"ok": False, "fehler": "Unterschrift ungültig"}
    with _sperre:
        if t <= int(_einst("shop_letzt_t") or 0):
            return {"ok": False, "fehler": "Unterschrift schon benutzt"}
        _einst("shop_letzt_t", str(t))
        L = _json_einst_liste("shop_eingang")
        if was == "abrufen":
            return {"ok": True, "liste": L}
        if was == "status":
            tag_u, _n, _r, _b = _zaehlen()
            v = json.loads(_einst("vorrat") or "{}") if _einst("vorrat") else {}
            G = [{"g": x.get("g"), "s": 1 if x.get("gesperrt") else 0, "k": x.get("k") or "", "b": x.get("bis") or "", "r": x.get("rest"),
                  "a": x.get("akt") or "", "h": 1 if x.get("heute") else 0} for x in _admin_geraete()]
            return {"ok": True, "status": {"t": int(time.time() * 1000), "p": 1 if _paket_tag(tag_u) == heute() else 0,
                                           "v": _datum(int(max(v, key=int))) if v else "", "g": G, "k": _status_kuriere(),
                                           "wn": _einst("werkstatt_namen") or ""}}
        if was == "antwort":
            try:
                a = json.loads(d)
            except Exception:
                return {"ok": False, "fehler": "Antwort beschädigt."}
            adr, i, c = str(a.get("adr") or ""), str(a.get("i") or ""), str(a.get("c") or "")
            if len(adr) != 32 or not 8 <= len(i) <= 32 or not 20 <= len(c) <= 4000:
                return {"ok": False, "fehler": "Antwort beschädigt."}
            nr = int(_einst("shop_antw_nr") or 0) + 1
            _einst("shop_antw_nr", str(nr))
            _hinweis(adr, "antwort", "info", "Antwort von OFFK3Y", "", "shopantw-%d" % nr, extra={"c": c, "i": i})
            _log("Admin-Codec: Antwort an Kurier %s..." % adr[:8])
            return {"ok": True}
        if was == "erledigt":
            weg = set(ids)
            _einst("shop_eingang", json.dumps([x for x in L if int(x.get("id", 0)) not in weg]))
            return {"ok": True}
    return {"ok": False, "fehler": "ungültig"}


SUPPORT_MAX_TAG = 60

WIDERRUF_MAX_TAG = 200


def widerruf_melden(b64, b64_admin, b64_shop=None):

    return support_melden(b64, b64_admin, b64_shop, widerruf=True)


def support_melden(b64, b64_admin, b64_shop=None, widerruf=False):

    with _sperre:
        try:
            roh = K.von_b64u(str(b64 or ""))
        except Exception:
            return {"ok": False, "fehler": "Nachricht beschädigt."}
        if len(roh) < 101 or len(roh) > 6000 or roh[:4] != b"BVP1":
            return {"ok": False, "fehler": "Nachricht beschädigt."}
        z = _json_einst("support_zahl")
        zs = ("w%d" if widerruf else "%d") % heute()
        n = int(z.get(zs) or 0)
        if n >= (WIDERRUF_MAX_TAG if widerruf else SUPPORT_MAX_TAG):
            return {"ok": False, "fehler": "Heute sind schon sehr viele Anfragen eingegangen – bitte morgen nochmal."}
        _einst("support_zahl", json.dumps(dict({k: v for k, v in z.items() if k in (str(heute()), "w%d" % heute())}, **{zs: n + 1})))
        shop = _shop_ablegen("support", b64_shop)
        if not shop or _rueck_platz():
            _rueck_ev(["problem", "a" * 32, K.b64u(roh), heute()])
        online = _admin_problem_ablegen("support", b64_admin)
        if widerruf:
            hinweis_admin("rot", "Widerruf über die Homepage", "Ein Kunde widerruft einen Vertrag. Die Nachricht erscheint gleich hier im Chat. Bitte gleich eine "
                          "Eingangsbestätigung an die angegebene Adresse schicken." if shop else "Ein Kunde widerruft einen Vertrag. Lesbar nach dem nächsten Rückfilm.",
                          "widerruf-%d-%d" % (heute(), n + 1))
            return {"ok": True, "t": int(time.time() * 1000)}
        if shop:
            hinweis_admin("info", "Support-Anfrage über die Homepage", "Die Nachricht erscheint gleich hier im Chat.", "support-%d-%d" % (heute(), n + 1), laut=_laut_ohne_konto())
            return {"ok": True}
        hinweis_admin("info", "Support-Anfrage über die Homepage",
                      "Jemand hat über den Support auf offk3y.de eine Frage gestellt. Lesen: auf „OFFK3Y“ tippen → Online-Werkstatt."
                      if online else "Jemand hat über den Support auf offk3y.de eine Frage gestellt. Lesbar nach dem nächsten Rückfilm in der Werkstatt unter „Gemeldete Probleme“.",
                      "support-%d-%d" % (heute(), n + 1), laut=_laut_ohne_konto())
        return {"ok": True}


BESTELLUNG_MAX_TAG = 200


def bestellung_melden(b64, b64_admin, b64_shop=None):

    with _sperre:
        try:
            roh = K.von_b64u(str(b64 or ""))
        except Exception:
            return {"ok": False, "fehler": "Anfrage beschädigt."}
        if len(roh) < 101 or len(roh) > 9000 or roh[:4] != b"BVP1":
            return {"ok": False, "fehler": "Anfrage beschädigt."}
        z = _json_einst("bestellung_zahl")
        n = int(z.get(str(heute())) or 0)
        if n >= BESTELLUNG_MAX_TAG:
            return {"ok": False, "fehler": "Heute sind schon sehr viele Anfragen eingegangen – bitte morgen nochmal."}
        _einst("bestellung_zahl", json.dumps({str(heute()): n + 1}))
        shop = _shop_ablegen("kauf", b64_shop)
        if not shop or _rueck_platz():
            _rueck_ev(["problem", "b" * 32, K.b64u(roh), heute()])
        online = _admin_problem_ablegen("kauf", b64_admin)
        if shop:
            hinweis_admin("info", "Neue Bestellung im Shop", "Die Anfrage erscheint gleich hier im Chat.", "kauf-%d-%d" % (heute(), n + 1), laut=_laut_ohne_konto())
            return {"ok": True}
        hinweis_admin("info", "Neue Bestellung im Shop",
                      "Jemand hat auf offk3y.de eine Bestellung angefragt. Wer, was und wie er zahlen möchte: auf „OFFK3Y“ tippen → Online-Werkstatt."
                      if online else "Jemand hat auf offk3y.de eine Bestellung angefragt. Lesbar nach dem nächsten Rückfilm in der Werkstatt unter „Gemeldete Probleme“.",
                      "kauf-%d-%d" % (heute(), n + 1), laut=_laut_ohne_konto())
        return {"ok": True}


def kurier_weg_fuer(adr):

    e = _json_einst("kurier_weg").get(adr)
    return e.get("b") if e else None

def werkstatt_alarm(roh):

    ws_b64, _q = _siegel()
    if not ws_b64 or len(roh) < 4 + 8 + 2 + 64 or roh[:4] != b"BVA1":
        return {"ok": False, "fehler": "Das ist kein Werkstatt-Alarm."}
    if not K.ecdsa_pruefen(K.von_b64u(ws_b64), roh[:-64], roh[-64:]):
        _log("Werkstatt-Alarm ABGELEHNT (Unterschrift stimmt nicht)")
        return {"ok": False, "fehler": "Unterschrift der Werkstatt stimmt nicht."}
    t = int.from_bytes(roh[4:12], "big")
    if abs(time.time() * 1000 - t) > 3600 * 1000:
        return {"ok": False, "fehler": "Alarm ist zu alt."}
    try:
        d = json.loads(roh[12:-64].decode("utf-8"))
    except Exception:
        return {"ok": False, "fehler": "Alarm ist beschaedigt."}
    titel, text = str(d.get("titel") or "Werkstatt-Alarm")[:80], str(d.get("text") or "")[:600]
    _log("Werkstatt-Alarm: %s" % titel)
    hinweis_admin("rot", titel, text, "wk-alarm-%s" % hashlib.sha256(roh[12:-64]).hexdigest()[:16])
    return {"ok": True}


def hinweis_admin(stufe, titel, text, schluessel=None, ziel=None, laut=True):
    return _hinweis(_einst("admin_adr"), "server", stufe, titel, text, schluessel, ziel, laut=laut)


SELBST_STATUS = "/var/lib/offk3y-selbstpruefung-status/status.txt"
SELBST_HOECHSTENS_S = 36 * 3600

def selbstpruefung_beobachten():
    import os as _os
    if not _os.path.isdir(_os.path.dirname(SELBST_STATUS)):
        return
    while True:
        try:
            t = open(SELBST_STATUS, encoding="utf-8").read().strip()[:300]
            alt = time.time() - _os.path.getmtime(SELBST_STATUS)
            if "ABWEICHUNG" in t:
                hinweis_admin("rot", "Server-Einstellungen verändert", "Selbstprüfung: " + re.sub(r"[^\w .,:;/()+=#|-]", "", t)[:200],
                              "selbst-%d" % (int(time.time()) // 21600))
            elif alt > SELBST_HOECHSTENS_S:
                hinweis_admin("rot", "Server-Selbstprüfung läuft nicht", "Seit %d Std. keine Prüfung - abgeschaltet?" % int(alt // 3600),
                              "selbst-alt-%d" % (int(time.time()) // 21600))
        except FileNotFoundError:
            hinweis_admin("rot", "Server-Selbstprüfung fehlt", "Kein Prüfergebnis vorhanden", "selbst-fehlt-%d" % (int(time.time()) // 21600))
        except Exception as e:
            _log("Selbstpruefung beobachten: %s" % type(e).__name__)
        time.sleep(600)


def hinweise_holen(adr, geheim, seit=0, pub=None):
    with _sperre:
        if not _adr_pruefen(adr, geheim):
            return {"ok": False, "fehler": "Adresse und Geheimnis passen nicht."}
        _kurier_pub_merken(adr, pub)
        alle = _json_einst("hinweise")
        liste = [h for h in alle.get(adr, []) if int(h["id"]) > int(seit or 0)]
        if any(h.get("ci") for h in liste):
            inh = _json_einst("kn_inhalt")
            liste = [dict(h, c=(inh.get(h["ci"]) or {}).get("c", ""), k=(inh.get(h["ci"]) or {}).get("k", ""), s2=(inh.get(h["ci"]) or {}).get("s2", ""))
                     if h.get("ci") else h for h in liste]
        if int(seit or 0) > 0 and len(liste) != len(alle.get(adr, [])):
            if liste: alle[adr] = liste
            else: alle.pop(adr, None)
            _einst("hinweise", json.dumps(alle))

        gel = _json_einst("nachr_gelesen")
        for h in liste:
            if h.get("a") in ("kunde", "wn") and h.get("n") is not None and str(h["n"]) not in gel:
                gel[str(h["n"])] = int(time.time())
                _rueck_ev(["nachr", int(h["n"]), "gelesen", heute()])
        if len(gel) != len(_json_einst("nachr_gelesen")):
            _einst("nachr_gelesen", json.dumps(dict(list(gel.items())[-2000:])))
        z = _zugang()
        return {"ok": True, "hinweise": liste, "admin": _einst("admin_adr") == adr, "online": bool(z and z.get("adr") == adr),
                "problem_offen": bool(_json_einst("problem_offen").get(adr)),
                "weg_b": _einst("kweg_block") or "",
                "lb": logbuch_beweis(adr),
                "au_mein": _json_einst("kurier_ausweise").get(adr, "")}


LB_BLATT = re.compile(r"[0-9a-f]{32}\|[0-9a-f]{32}:[0-9]{1,7}(?:,[0-9a-f]{32}:[0-9]{1,7}){0,199}")
LB_LEER = hashlib.sha256(b"\x02OKLB1-leer").digest()
_LB_MERK = {"k": None, "ebenen": None, "index": None, "blatt": None}


def lb_ebenen(blaetter):

    ebenen = [[hashlib.sha256(b"\x00" + b.encode("utf-8")).digest() for b in blaetter]]
    while len(ebenen[-1]) > 1:
        e = ebenen[-1]
        ebenen.append([hashlib.sha256(b"\x01" + e[i] + e[i + 1]).digest() if i + 1 < len(e) else e[i] for i in range(0, len(e), 2)])
    return ebenen


def _logbuch_aus_paket(bl_w):
    neu = [x for x in (bl_w.get("KLBB") or []) if len(x) <= 8000]
    kopf = next((x for x in reversed(bl_w.get("KLBK") or []) if len(x) == 44 + 64), None)
    if not neu and kopf is None:
        return
    blatt = _json_einst("lb_blatt")
    for x in neu:
        try:
            s = x.decode("ascii")
        except UnicodeDecodeError:
            continue
        if LB_BLATT.fullmatch(s):
            blatt[s[:32]] = s
    if neu:
        _einst("lb_blatt", json.dumps(blatt, separators=(",", ":")))
        _LB_MERK["k"] = None
    if kopf is None:
        return
    tag, n, z = int.from_bytes(kopf[:4], "big"), int.from_bytes(kopf[4:8], "big"), int.from_bytes(kopf[40:44], "big")
    adrs = sorted(blatt)
    e = lb_ebenen([blatt[a] for a in adrs])
    wurzel = e[-1][0] if e[0] else LB_LEER
    ok = n == len(adrs) and wurzel == kopf[8:40]
    if ok:
        _einst("lb_kopf", K.b64u(kopf))
    else:
        _log("Schluessel-Logbuch: Wurzel passt nicht (%d Blaetter hier, %d laut Medion) - Medion schickt neu" % (len(adrs), n))
    _rueck_ev(["klog", tag, 1 if ok else 0, z])


def logbuch_beweis(adr):

    try:
        k = _einst("lb_kopf") or ""
        if not k or not re.fullmatch(r"[0-9a-f]{32}", str(adr)):
            return ""
        m = _LB_MERK
        if m["k"] != k:
            blatt = _json_einst("lb_blatt")
            adrs = sorted(blatt)
            e = lb_ebenen([blatt[a] for a in adrs])
            if not adrs or e[-1][0] != K.von_b64u(k)[8:40]:
                return ""
            m.update(k=k, ebenen=e, index={a: i for i, a in enumerate(adrs)}, blatt=blatt)
        blatt = m["blatt"]
        if str(adr) not in blatt:
            return {"k": k, "b": "", "p": []}
        i, pfad = m["index"][str(adr)], []
        for e in m["ebenen"][:-1]:
            if i % 2:
                pfad.append([0, e[i - 1].hex()])
            elif i + 1 < len(e):
                pfad.append([1, e[i + 1].hex()])
            i //= 2
        return {"k": k, "b": blatt[str(adr)], "p": pfad}
    except Exception:
        return ""


RUECK_EV_WEICH = 3000000
RUECK_EV_HART = 6000000
RUECK_EV_GROSS = 400
def _rueck_platz():

    return len(_einst("rueck_ev") or "") < RUECK_EV_WEICH


def _rueck_ev(ev):
    with _sperre:
        nr = int(_einst("rueck_nr") or 0) + 1
        _einst("rueck_nr", str(nr))
        L = json.loads(_einst("rueck_ev") or "[]")
        L.append([nr, int(time.time())] + list(ev))
        L = L[-50000:]
        s = json.dumps(L)
        if len(s) > RUECK_EV_HART:
            groessen = [len(json.dumps(e)) + 2 for e in L]
            summe, weg = sum(groessen), set()
            for i, g in enumerate(groessen[:-1]):
                if summe <= RUECK_EV_HART:
                    break
                if g > RUECK_EV_GROSS:
                    weg.add(i)
                    summe -= g
            if weg:
                L = [e for i, e in enumerate(L) if i not in weg]
                s = json.dumps(L)
                _log("Rueckfilm-Speicher voll: %d alte Meldungen verworfen" % len(weg))
                hinweis_admin("rot", "Rückfilm-Speicher voll", "Die Werkstatt hat lange nicht quittiert (oder jemand schickt massenhaft Meldungen). "
                              "%d alte Meldungen wurden verworfen. Bitte den Rückfilm einlesen." % len(weg), "rueck-voll-%d" % heute())
        _einst("rueck_ev", s)
        return nr


def _srv_schluessel():


    d = _ruhe_einst("srv_d", lambda: "%064x" % K.schluesselpaar()[0])
    return int(d, 16)


_SRV_FP = {"fp": ""}


def srv_fingerabdruck():

    if not _SRV_FP["fp"]:
        h = hashlib.sha256(K.pub_bytes(K._mal(_srv_schluessel(), K.G))).hexdigest()[:16].upper()
        _SRV_FP["fp"] = " ".join(h[i:i + 4] for i in range(0, 16, 4))
    return _SRV_FP["fp"]


_RUECK_MERK = {"k": None, "erg": None}
_rueck_rechnen = threading.Lock()


def rueck_holen():
    with _sperre:
        stand = _rueck_vorbereiten()
    if not stand.get("ok"):
        return stand
    with _rueck_rechnen:
        m = _RUECK_MERK
        if m["k"] == stand["k"] and m["erg"]:
            return dict(m["erg"])
        erg = _rueck_rechnen_jetzt(stand)
        try:
            erg["fp"] = srv_fingerabdruck()
        except Exception:
            pass
        m["k"], m["erg"] = stand["k"], erg
        return dict(erg)


def _fp_sicher():
    try:
        return srv_fingerabdruck()
    except Exception:
        return ""


def _rueck_rechnen_jetzt(stand):

    import zlib
    ack = stand["ack"]
    L = [e for e in json.loads(stand["roh"]) if int(e[0]) > ack][:20000]
    nr = int(L[-1][0]) if L else ack
    daten = zlib.compress(json.dumps({"ev": [e[2:] for e in L], "t": int(time.time())}, separators=(",", ":")).encode(), 9)
    roh = K.rueck_verpacken(stand["d"], K.von_b64u(stand["wk"]), nr, daten)
    return {"ok": True, "nr": nr, "b64": K.b64u(roh), "anzahl": len(L)}


def _rueck_vorbereiten():

    with _sperre:
        _abgeholt_abgeben()
        if _einst("bind_snap") != "2":
            _einst("bind_snap", "2")
            for g, b in _alle_bindungen():
                _rueck_ev(["bind", g, (b.get("adr") or "")[:8], heute()])
        if kuriere_fn:
            try:
                tage = {}
                for a, tg in (kuriere_fn() or {}).items():
                    if a:
                        tage[str(a)[:8]] = max(int(tg), tage.get(str(a)[:8], 0))
                stand = json.dumps(sorted(tage.items()))
                if stand != (_einst("kur_stand") or ""):
                    _einst("kur_stand", stand)
                    _rueck_ev(["kursnap", heute()])
                    nach = {}
                    for k8, tg in tage.items():
                        nach.setdefault(tg, []).append(k8)
                    for tg, ks in sorted(nach.items()):
                        ks = sorted(ks)
                        for i in range(0, len(ks), 2000):
                            _rueck_ev(["kurtag", tg, "".join(ks[i:i + 2000])])
                    if kuriere_seit_fn:
                        try:
                            se = kuriere_seit_fn() or {}
                            kette = "".join("%s%05d" % (k8, int(se[k8])) for k8 in sorted(tage) if k8 in se and 0 <= int(se[k8]) < 100000)
                            for i in range(0, len(kette), 13 * 2000):
                                _rueck_ev(["kurseit", kette[i:i + 13 * 2000]])
                        except Exception as e:
                            _log("Kurier-Seit: %s" % type(e).__name__)
            except Exception as e:
                _log("Kurier-Liste: %s" % e)
            try:
                h0 = heute()


                if not int(_einst("neu1_stand") or 0):
                    aktiv = sorted(str(a) for a, tg in (kuriere_fn() or {}).items() if a and len(str(a)) == 32 and int(tg) >= h0 - NEU1_LEER_TAGE)
                    pw = hashlib.sha256(",".join(aktiv).encode()).hexdigest()[:32]
                    if pw != (_einst("aktiv_stand") or ""):
                        _einst("aktiv_stand", pw)
                        _rueck_ev(["aktiv", aktiv])
            except Exception as e:
                _log("Aktiv-Liste: %s" % type(e).__name__)
        if fahrt_fn and _einst("fahrt_tag") != str(heute()):
            try:
                b = fahrt_fn()
                if isinstance(b, dict):
                    _einst("fahrt_tag", str(heute()))
                    _rueck_ev(["fahrt", heute(), b])
            except Exception as e:
                _log("Fahrtenschreiber: %s" % type(e).__name__)
        if _einst("brief_snap") != "1":
            _einst("brief_snap", "1")
            m = _json_einst("schluesselbriefe")
            for kb, e in m.items():
                if isinstance(e, dict) and e.get("a"):
                    _rueck_ev(["sb", "kb-" + kb, str(e["a"])[:8], int(e.get("t") or 0) // 86400])
                    e["g"] = 1
            _einst("schluesselbriefe", json.dumps(m))
        if not _einst("admin_snap") and _einst("admin_adr") and _gids_von(_einst("admin_adr")):
            _einst("admin_snap", "1")
            _rueck_ev(["srvadmin", _gids_von(_einst("admin_adr"))[0], heute()])
        wk = _einst("wk_pub")
        if not wk:
            return {"ok": False, "fehler": "Werkstatt-Schluessel noch unbekannt (kommt mit dem ersten Tagespaket)."}
        ack = int(_einst("rueck_ack") or 0)
        d = _srv_schluessel()


        return {"ok": True, "k": (int(_einst("rueck_nr") or 0), ack, wk, d), "roh": _einst("rueck_ev") or "[]", "ack": ack, "wk": wk, "d": d}


def _automatik_aus_paket(alles, tag, n_umschlaege, nichts_weg=False):

    ex = alles.get("extras") or {}
    if alles.get("codes") is not None:
        codes = {h.hex(): int(m) for h, m in alles["codes"].items()}
        _einst("codes", json.dumps({**_json_einst("codes"), **codes} if nichts_weg else codes))
    if ex.get("wk_pub"):
        _einst("wk_pub", K.b64u(ex["wk_pub"]))
    if "admin" in ex:
        neu = ex["admin"].hex() if ex["admin"] else ""
        if neu != (_einst("admin_hash") or ""):
            _einst("admin_hash", neu)
            _einst("admin_adr", "")
    ack = int(ex.get("rueck_ack") or 0)
    if ack > int(_einst("rueck_ack") or 0):
        _einst("rueck_ack", str(ack))
        _einst("rueck_ack_zeit", str(int(time.time())))
        L = [e for e in json.loads(_einst("rueck_ev") or "[]") if int(e[0]) > ack]
        _einst("rueck_ev", json.dumps(L))
    _rueck_ev(["paket", tag, n_umschlaege])
    _einst("paket_tag", str(tag))
    if _einst("paket_fehlt") == str(tag):
        hinweis_admin("ok", "Tagespaket angekommen", "%d Geräte – alles wieder in Ordnung." % n_umschlaege, "paket-ok-%d" % tag)


def _verlaengern(gid, monate):

    L = _json_einst("lizenz")
    h0 = heute()
    s = L.get(gid)
    if not s:
        e0, _a = _ende(gid)
        s = {"g": 0, "e": e0, "w": 0, "wb": None, "o": 0, "f": h0, "h": e0 if e0 is not None else h0}
    if s["e"] is None:
        s["e"] = _plus_monate(h0, int(s["g"]))
    basis = int(s["e"]) if int(s["e"]) >= h0 else h0
    if int(s.get("w") or 0) > 0 and int(s["e"]) < h0:
        basis, s["w"], s["wb"] = _plus_monate(h0, int(s["w"])), 0, None
    s["e"] = _plus_monate(basis, int(monate))
    s["hc"] = max(int(s.get("hc") or 0), int(s["e"]))
    L[gid] = s
    _einst("lizenz", json.dumps(L))
    _rueck_ev(["ende", gid, int(s["e"])])
    _ABGELAUFEN["t"] = 0.0
    return int(s["e"])

def aufladen(adr, geheim, code):
    with _sperre:
        if not _adr_pruefen(adr, geheim):
            return {"ok": False, "fehler": "Adresse und Geheimnis passen nicht."}
        jetzt = time.time()
        fehl = [z for z in _versuche.get(adr, []) if jetzt - z < 3600]
        if len(fehl) >= 10:
            return {"ok": False, "fehler": "Zu viele falsche Codes – bitte in einer Stunde nochmal."}
        n = K.code_normal(code)
        if not _gids_von(adr):
            return {"ok": False, "fehler": "Dieser Code ist nicht gültig."}
        if n.startswith("ADM"):
            soll = _einst("admin_hash") or ""
            schon = _einst("admin_adr") or ""
            if soll and schon and schon != adr and hashlib.sha256(b"BVA1" + n.encode()).hexdigest() == soll:

                _versuche[adr] = fehl + [jetzt]
                _log("Admin-Code ein zweites Mal versucht (Kurier %s...) - abgelehnt" % adr[:8])
                return {"ok": False, "fehler": "Dieser Code ist nicht gültig."}
            if soll and hashlib.sha256(b"BVA1" + n.encode()).hexdigest() == soll:
                _einst("admin_adr", adr)
                _rueck_ev(["srvadmin", _gids_von(adr)[0], heute()])
                _log("Admin-Kurier gesetzt: %s..." % adr[:8])
                _hinweis(adr, "server", "ok", "SERVER-Meldungen aktiv ✓", "Dieses OFFK3Y bekommt ab jetzt alle Meldungen des Servers. Einzelheiten stehen immer nur in der Werkstatt.")
                return {"ok": True, "art": "admin"}
            _versuche[adr] = fehl + [jetzt]
            return {"ok": False, "fehler": "Dieser Admin-Code ist hier noch nicht gültig – er gilt erst, wenn das nächste Tagespaket beim Server angekommen ist."}
        h = K.code_hash(n).hex()
        m = _json_einst("codes").get(h)
        benutzt = _json_einst("codes_benutzt")
        if h in benutzt and benutzt[h].get("gid") in _gids_von(adr):


            e_jetzt, _a = _ende(benutzt[h]["gid"])
            return {"ok": False, "schon_meins": True,
                    "fehler": "Dieser Code ist schon benutzt – für dein Gerät, die Laufzeit ist verlängert ✓ Tagescodes bis %s." % (_datum(e_jetzt) if e_jetzt is not None else "?")}
        if not m or h in benutzt:
            _versuche[adr] = fehl + [jetzt]
            return {"ok": False, "fehler": "Dieser Code ist schon benutzt." if h in benutzt else "Dieser Code ist nicht gültig."}
        gids = _gids_von(adr)
        if not gids:
            return {"ok": False, "fehler": "Mit diesem OFFK3Y ist kein OFFK3Y-Gerät verbunden – erst verbinden, dann aufladen."}
        gid = gids[0]
        b = _bindung_get(gid)
        if b and b.get("gesperrt"):
            return {"ok": False, "fehler": "Dieses Gerät ist als verloren gemeldet."}
        benutzt[h] = {"gid": gid, "tag": heute()}
        _einst("codes_benutzt", json.dumps(benutzt))
        ende = _verlaengern(gid, int(m))
        _rueck_ev(["code", h, gid, heute()])
        _log("Aufladecode eingeloest: %s +%d Monate -> bis %s" % (gid, int(m), _datum(ende)))
        _hinweis(adr, "bv", "ok", "Aufgeladen ✓", "+%d Monate – Tagescodes bis %s." % (int(m), _datum(ende)), extra={"k": "auf", "m": int(m), "d": _datum(ende)})
        offen = sum(1 for x in _json_einst("codes") if x not in benutzt)
        if offen < CODES_WENIG:
            hinweis_admin("info", "Aufladecodes fast aufgebraucht", "Nur noch %d offene Codes – in der Werkstatt neue erzeugen." % offen, "codes-%d" % offen)
        return {"ok": True, "art": "code", "monate": int(m), "bis": ende, "bis_text": _datum(ende)}


ADMIN_ZEIT_MS = 5 * 60000
OKA_FENSTER_MS = 15 * 60000
SITZUNG_S = 20 * 60
ANMELDEN_FEHL_MAX = 8
ADMIN_PROBLEME_MAX = 200
ADMIN_PROBLEME_BYTE = 6000000
AUFTRAG_OEFFNET = ("freigeben", "laufzeit", "frist", "codes", "anmeldung")
AUFTRAG_TEXT = {1: "ausgeführt ✓", 2: "in der Werkstatt abgelehnt", 3: "von der Werkstatt verworfen (Prüfung)", 4: "Entsperren wartet in der Offline-Werkstatt auf deinen Tipp",
                5: "abgelaufen (nicht bestätigt)"}
_SITZUNG = {}
_ADMIN_T = {"t": 0, "fehl": []}

def _zugang():
    z = _json_einst("zugang")
    return z if z.get("sig") and z.get("adr") else None


def _zugang_uebernehmen(block, auftraege):
    z = K.zugang_lesen(block)
    if z is None:
        return
    alt = _json_einst("zugang")
    neu = {"nr": z["nr"]} if z["aus"] else {"nr": z["nr"], "sig": K.b64u(z["sig"]), "dh": K.b64u(z["dh"]), "adr": z["adr"],
                                             "auth": K.b64u(z["auth"]), "block": K.b64u(z["block"])}
    if int(alt.get("nr") or -1) != neu["nr"] or alt.get("sig") != neu.get("sig"):
        _einst("zugang", json.dumps(neu))
        _einst("auth_n", "0")
        _SITZUNG.clear()
        if alt.get("dh") != neu.get("dh"):
            _einst("admin_probleme", "[]")
        _log("Online-Werkstatt: %s (Zugang Nr. %d)" % ("widerrufen" if z["aus"] else "Admin-OFFK3Y %s... eingerichtet" % z["adr"][:8], neu["nr"]))
        if not z["aus"]:
            _hinweis(z["adr"], "server", "ok", "Online-Werkstatt eingerichtet ✓", "Ab jetzt: auf „OFFK3Y“ tippen → Online-Werkstatt. Zugang Nr. %d." % neu["nr"])
    elif alt.get("block") != neu.get("block") and neu.get("block"):
        alt["block"] = neu["block"]; _einst("zugang", json.dumps(alt))
    if auftraege:
        st = _json_einst("auftrag_stand")
        for i, s in auftraege.items():
            st[bytes(i).hex()] = int(s)
        _einst("auftrag_stand", json.dumps(dict(list(st.items())[-500:])))


def admin_zugang(adr, geheim):
    if not _adr_pruefen(adr, geheim):
        return {"ok": False, "fehler": "Adresse und Geheimnis passen nicht."}
    z = _zugang()
    return {"ok": True, "eingerichtet": bool(z), "ich": bool(z and z["adr"] == adr), "nr": int((z or _json_einst("zugang")).get("nr") or 0),
            "sig": (z or {}).get("sig", "") if z and z["adr"] == adr else ""}

def _admin_pruefen(d, mit_sitzung=True):

    adr, geheim = str(d.get("adr", "")), str(d.get("geheim", ""))
    if not _adr_pruefen(adr, geheim):
        return None, None, "Adresse und Geheimnis passen nicht."
    z = _zugang()
    if not z:
        return None, None, "Die Online-Werkstatt ist nicht eingerichtet (oder wurde widerrufen)."
    if z["adr"] != adr:
        return None, None, "Dieses OFFK3Y ist nicht der Admin-OFFK3Y."
    was, text, sitz = str(d.get("was", ""))[:20], str(d.get("d", "")), str(d.get("sitzung", "") if mit_sitzung else "")
    try:
        t = int(d.get("t"))
    except (TypeError, ValueError):
        return None, None, "Anfrage beschädigt."
    if len(text) > 20000:
        return None, None, "Anfrage zu groß."
    if abs(t - int(time.time() * 1000)) > ADMIN_ZEIT_MS:
        return None, None, "Die Uhrzeit des Handys weicht zu weit ab – bitte die Uhr prüfen."
    if mit_sitzung:
        s = _SITZUNG.get(sitz)
        if not s or s["bis"] < time.time() or s["nr"] != z["nr"]:
            return None, None, "ABGELAUFEN"
    if t <= _ADMIN_T["t"]:
        return None, None, "Anfrage doppelt – bitte nochmal."
    if not K.admin_pruefen(K.von_b64u(z["sig"]), "OKAS1", was + "|" + str(t) + "|" + sitz + "|" + text, d.get("sig")):
        return None, None, "Unterschrift des Admin-OFFK3Y stimmt nicht."
    _ADMIN_T["t"] = t
    try:
        daten = json.loads(text) if text else {}
    except ValueError:
        daten = None
    if not isinstance(daten, dict):
        return None, None, "Anfrage beschädigt."
    return z, daten, None
def _oka_frisch(z, oka):
    try:
        zaehler, zeit = K.oka_lesen(oka, K.von_b64u(z["auth"]))
    except ValueError as e:
        return str(e)
    if zaehler <= int(_einst("auth_n") or 0):
        return "Dieser Code des OFFK3Y-Schlüssels war schon benutzt – den Schlüssel neu öffnen."
    if abs(zeit - int(time.time() * 1000)) > OKA_FENSTER_MS:
        return "Der Code des OFFK3Y-Schlüssels ist zu alt (oder die Uhr des Schlüssel-Handys geht falsch)."
    _einst("auth_n", str(zaehler))
    return None


def admin_anmelden(d):
    import secrets
    with _sperre:
        jetzt = time.time()
        _ADMIN_T["fehl"] = [x for x in _ADMIN_T["fehl"] if jetzt - x < 3600]
        if len(_ADMIN_T["fehl"]) >= ANMELDEN_FEHL_MAX:
            return {"ok": False, "fehler": "Zu viele Fehlversuche – in einer Stunde wieder."}
        z, daten, f = _admin_pruefen(d, mit_sitzung=False)
        if not f and str(d.get("was", "")) != "anmelden":
            f = "Anfrage beschädigt."
        if not f:
            f = _oka_frisch(z, daten.get("oka"))
        if f:


            za = _zugang()
            if za and za.get("adr") == str(d.get("adr", "")) and _adr_pruefen(str(d.get("adr", "")), str(d.get("geheim", ""))):
                _ADMIN_T["fehl"].append(jetzt)
            _log("Online-Werkstatt: Anmeldung abgelehnt (%s)" % f)
            return {"ok": False, "fehler": f}
        for k in [k for k, v in _SITZUNG.items() if v["bis"] < jetzt]:
            del _SITZUNG[k]
        s = secrets.token_hex(16)
        _SITZUNG[s] = {"bis": jetzt + SITZUNG_S, "nr": z["nr"]}
        _log("Online-Werkstatt: Admin angemeldet")
        return {"ok": True, "sitzung": s, "sekunden": SITZUNG_S, "nr": z["nr"]}


def _kurier_pub_merken(adr, pub):

    p = str(pub or "").lower()
    if len(p) != 130 or not p.startswith("04") or any(ch not in "0123456789abcdef" for ch in p):
        return


    P = _json_einst("kurier_pub")
    if P.get(adr) != p:
        jetzt = time.time()
        if jetzt - _PUB_OHNE.get(adr, 0) < 6 * 3600:
            return
        if not _gids_von(adr):
            if len(_PUB_OHNE) > 50000:
                _PUB_OHNE.clear()
            _PUB_OHNE[adr] = jetzt
            return
        if adr not in P and len(P) >= 20000:
            return
        P[adr] = p
        _einst("kurier_pub", json.dumps(P))


_PUB_OHNE = {}


def _kurier_pub_aufraeumen():

    with _sperre:
        P = _json_einst("kurier_pub")
        if not P:
            return
        mit = {str(b.get("adr") or "") for g, b in _alle_bindungen() if b.get("adr")}
        neu = {a: p for a, p in P.items() if a in mit}
        if len(neu) != len(P):
            _einst("kurier_pub", json.dumps(neu))
            _log("kurier_pub: %d Schluessel ohne Geraet entfernt" % (len(P) - len(neu)))
            print("  A6: kurier_pub - %d Eintraege ohne Geraet entfernt, %d bleiben" % (len(P) - len(neu), len(neu)), flush=True)


def _admin_problem_ablegen(adr, b64_admin, snr=0, b64_bild=None):
    z = _zugang()
    if not z or not b64_admin:
        return False
    try:
        roh = K.von_b64u(str(b64_admin))
    except Exception:
        return False
    if len(roh) < 101 or len(roh) > 9000 or roh[:4] != b"BVP2":
        return False
    L = _json_einst_liste("admin_probleme")
    nr = int(_einst("admin_problem_nr") or 0) + 1
    _einst("admin_problem_nr", str(nr))
    e = {"id": nr, "adr": adr, "t": int(time.time() * 1000), "c": K.b64u(roh), "antw": 0, "snr": int(snr or 0)}
    try:
        rb = K.von_b64u(str(b64_bild)) if b64_bild and len(str(b64_bild)) <= BILD_MAX else b""
    except Exception:
        rb = b""
    if len(rb) >= 101 and rb[:4] == b"BVB2":
        e["b"] = K.b64u(rb)
    L.append(e)
    for x in L[:-10]:
        x.pop("b", None)
    _einst("admin_probleme", json.dumps(_admin_kuerzen(L)))
    return True


def _admin_kuerzen(L):

    def mit(x):
        a = x.get("adr") or ""
        return a not in ("support", "kauf") and bool(_gids_von(a))
    while len(L) > ADMIN_PROBLEME_MAX or len(json.dumps(L)) > ADMIN_PROBLEME_BYTE:
        i = next((j for j, x in enumerate(L) if not mit(x)), 0)
        L.pop(i)
        if not L:
            break
    return L


def _json_einst_liste(name):
    try:
        v = json.loads(_einst(name) or "[]")
        return v if isinstance(v, list) else []
    except ValueError:
        return []

def _admin_geraete():

    binds, mit_u = dict(_alle_bindungen()), set(_umschlaege_alle())
    verloren, pubs = set(_verlorene()), _json_einst("kurier_pub")
    gids = sorted(mit_u | (set(binds) & verloren))[:500]
    aus = []
    for g in gids:
        b = binds.get(g) or {}
        try:
            bis, akt = _ende(g)
        except Exception:
            bis, akt = None, None
        aus.append({"g": g, "k": (b.get("adr") or "")[:8], "gesperrt": g in verloren, "bis": _datum(bis) if bis is not None else "",
                    "rest": (int(bis) - heute()) if bis is not None else None, "akt": _datum(akt) if akt is not None else "",
                    "heute": g in _ABG["heute"] and _ABG["tag"] == heute(), "umschlag": g in mit_u,
                    "p": pubs.get(b.get("adr") or "", "")})
    return aus


def _auftraege_liste():
    st, ack = _json_einst("auftrag_stand"), int(_einst("rueck_ack") or 0)
    aus = []
    for a in _json_einst_liste("auftraege_srv")[-60:]:
        s = st.get(a["id"])
        aus.append(dict(a, stand=AUFTRAG_TEXT.get(s, "unterwegs zur Werkstatt (wartet auf Rückfilm)" if int(a.get("ev") or 0) > ack
                                                  else "in der Werkstatt angekommen"), fertig=s in (1, 2, 3, 5)))
    return aus


def _auftrag_merken(z, s, asig, oeffnet):

    if not K.admin_pruefen(K.von_b64u(z["sig"]), "OKAB1", s, asig):
        return None, "Unterschrift des Auftrags stimmt nicht."
    try:
        a = json.loads(s) if len(s) <= 1000 else None
    except ValueError:
        a = None
    if not isinstance(a, dict) or not all(c in "0123456789abcdef" for c in str(a.get("id", ""))) or len(str(a.get("id", ""))) != 16:
        return None, "Auftrag beschädigt."
    art, gid = str(a.get("art", "")), str(a.get("gid") or "")
    if (not oeffnet and art != "sperren") or (oeffnet and art not in AUFTRAG_OEFFNET):
        return None, "Unbekannter Auftrag."
    if art in ("sperren", "freigeben", "laufzeit", "frist") and not (len(gid) == 16 and all(c in "0123456789abcdef" for c in gid)):
        return None, "Gerät fehlt."
    L = _json_einst_liste("auftraege_srv")
    if any(x["id"] == a["id"] for x in L):
        return None, "Diesen Auftrag gibt es schon."
    if abs(int(a.get("t") or 0) - int(time.time() * 1000)) > ADMIN_ZEIT_MS:
        return None, "Die Uhrzeit des Handys weicht zu weit ab."
    f = _oka_frisch(z, a.get("oka"))
    if f:
        return None, f
    ev = _rueck_ev(["auftrag", s, str(asig)])
    e = {"id": a["id"], "art": art, "gid": gid, "m": int(a.get("m") or 0), "n": int(a.get("n") or 0), "t": int(a.get("t") or 0), "ev": ev}
    L.append(e)
    _einst("auftraege_srv", json.dumps(L[-100:]))
    _log("Online-Werkstatt: Auftrag %s %s an die Werkstatt (Rückfilm Nr. %d)" % (art, gid[:8], ev))
    return e, None

def admin_rufen(d):
    with _sperre:
        z, daten, f = _admin_pruefen(d)
        if f:
            return {"ok": False, "fehler": "Sitzung abgelaufen – bitte neu anmelden." if f == "ABGELAUFEN" else f, "abgelaufen": f == "ABGELAUFEN"}
        was = str(d.get("was", ""))
        if was == "abmelden":
            _SITZUNG.pop(str(d.get("sitzung", "")), None)
            return {"ok": True}

        if was in ("probleme", "bild", "antworten", "erledigt", "nachricht", "auftrag"):
            return {"ok": False, "fehler": "Gibt es online nicht mehr – Anfragen im Admin-OFFK3Y-Gerät, alles Öffnende in der Offline-Werkstatt."}
        if was == "status":
            tag_u, n_u, _r, _b = _zaehlen()
            ack_zeit = int(_einst("rueck_ack_zeit") or 0)
            offen = sum(1 for e in json.loads(_einst("rueck_ev") or "[]") if int(e[0]) > int(_einst("rueck_ack") or 0) and e[2:3] != ["paket"])
            v = json.loads(_einst("vorrat") or "{}") if _einst("vorrat") else {}
            return {"ok": True, "tag": heute(), "paket_heute": _paket_tag(tag_u) == heute(), "geraete": _admin_geraete(),
                    "rueck_offen": offen, "rueck_zuletzt": ack_zeit * 1000, "vorrat_bis": _datum(int(max(v, key=int))) if v else "",
                    "auftraege": _auftraege_liste(), "probleme_offen": sum(1 for p in _json_einst_liste("admin_probleme") if not p.get("erledigt")),
                    "nr": z["nr"], "srv_fp": _fp_sicher()}
        if was == "probleme":
            return {"ok": True, "probleme": [{"id": p["id"], "k": p["adr"][:8], "t": p["t"], "c": p["c"], "antw": p.get("antw", 0),
                                              "erledigt": bool(p.get("erledigt")), "n": p.get("n") or [], "bild": bool(p.get("b"))}
                                             for p in _json_einst_liste("admin_probleme")][-100:]}
        if was == "bild":
            p = next((x for x in _json_einst_liste("admin_probleme") if int(x["id"]) == int(daten.get("id") or 0)), None)
            return {"ok": True, "b": (p or {}).get("b") or ""}
        if was in ("antworten", "erledigt"):
            L = _json_einst_liste("admin_probleme")
            p = next((x for x in L if int(x["id"]) == int(daten.get("id") or 0)), None)
            if not p:
                return {"ok": False, "fehler": "Meldung nicht gefunden."}
            if was == "erledigt":
                p["erledigt"] = True
                if p.get("snr"):
                    _problem_zu(p["adr"], p["snr"])
            else:
                c, i = str(daten.get("c") or ""), str(daten.get("i") or "")
                if not 20 <= len(c) <= 3000 or not 8 <= len(i) <= 32:
                    return {"ok": False, "fehler": "Antwort beschädigt."}
                f = _oka_frisch(z, daten.get("oka"))
                if f:
                    return {"ok": False, "fehler": f}
                p["antw"] = int(p.get("antw") or 0) + 1
                _hinweis(p["adr"], "antwort", "info", "Antwort von OFFK3Y", "", "antw-%d-%d" % (p["id"], p["antw"]), extra={"c": c, "i": i})
                _log("Online-Werkstatt: Antwort auf Meldung %d an Kurier %s..." % (p["id"], p["adr"][:8]))
            _einst("admin_probleme", json.dumps(L))
            return {"ok": True}
        if was == "nachricht":
            gid, c, e8 = str(daten.get("gid") or ""), str(daten.get("c") or ""), str(daten.get("e") or "")
            if not (len(gid) == 16 and 20 <= len(c) <= 4000 and len(e8) == 130 and e8.startswith("04")):
                return {"ok": False, "fehler": "Nachricht beschädigt."}
            b = _bindung_get(gid)
            if not b or not b.get("adr"):
                return {"ok": False, "fehler": "Dieses Gerät ist mit keinem OFFK3Y verbunden."}
            f = _oka_frisch(z, daten.get("oka"))
            if f:
                return {"ok": False, "fehler": f}
            nr = int(_einst("kn_nr") or 0) + 1
            _einst("kn_nr", str(nr))
            _hinweis(b["adr"], "kn", "info", "Nachricht von OFFK3Y", "", "kn-admin-%d" % nr, extra={"c": c, "e": e8})
            _log("Online-Werkstatt: Nachricht an Kurier %s... (Gerät %s)" % (b["adr"][:8], gid[:8]))
            return {"ok": True}
        if was == "sperren":
            e, f = _auftrag_merken(z, str(daten.get("auftrag") or ""), daten.get("asig"), oeffnet=False)
            if f:
                return {"ok": False, "fehler": f}
            b = _bindung_get(e["gid"])
            if b:
                if not b.get("gesperrt"):
                    b["gesperrt"] = True
                    _bindung_setzen(e["gid"], b)
            else:
                _bindung_setzen(e["gid"], {"adr": None, "nr": 0, "gesperrt": True, "freigabe": 0})
            _log("NOT-AUS vom Admin-OFFK3Y fuer %s" % e["gid"])
            return {"ok": True, "auftrag": e}
        if was == "auftrag":
            e, f = _auftrag_merken(z, str(daten.get("auftrag") or ""), daten.get("asig"), oeffnet=True)
            if f:
                return {"ok": False, "fehler": f}
            return {"ok": True, "auftrag": e}
        return {"ok": False, "fehler": "Unbekannte Anfrage."}


def _alle_bindungen():
    if _db:
        with _db() as c:
            return [(z[0], {"adr": z[1], "gesperrt": z[2]}) for z in c.execute("SELECT gid, adr, gesperrt FROM tag_bindung").fetchall()]
    return list(RAM["bindungen"].items())


KURIER_NACHLAUF_TAGE = 14


def pruefen(stunde=None):

    st = _berlin_stunde() if stunde is None else int(stunde)
    h0 = heute()
    with _sperre:
        _vorrat_aktivieren()

        if st >= UHR_PAKET and _einst("admin_adr") and _WACHE.get("paket") != h0 and _einst("paket_fehlt") != str(h0):
            if _paket_tag(0) == h0 or _paket_tag(_zaehlen()[0]) == h0:
                _WACHE["paket"] = h0
            elif hinweis_admin("rot", "Kein Tagespaket heute", "Bis %d Uhr kam kein Paket an. Offline-Laptop (Film) und Online-Laptop (Brücke) prüfen." % UHR_PAKET, "paket-fehlt-%d" % h0):
                _einst("paket_fehlt", str(h0))

        if st >= UHR_ERINNERN and _WACHE.get("erinnert") != h0:
            _WACHE["erinnert"] = h0
            for gid, b in _alle_bindungen():
                if not b.get("adr") or b.get("gesperrt"):
                    continue
                ende, _a = _ende(gid)
                if ende is None:
                    continue
                rest = int(ende) - h0


                stufe = min([s for s in ERINNERN_TAGE if 1 <= rest <= s] or [0])

                if stufe:
                    titel = "Noch %d %s" % (rest, "Tag" if rest == 1 else "Tage")
                    text = ("Dein OFFK3Y-Gerät bekommt Tagescodes bis %s. Zum Verlängern: „Laufzeit aufladen“ (auf „OFFK3Y“ tippen → Ich)." % _datum(ende) if stufe == 14 else
                            "Ab %s keine Tagescodes mehr. Jetzt aufladen, damit nichts unterbricht." % _datum(int(ende) + 1) if stufe == 3 else
                            "Morgen (%s) ist der letzte Tag mit Tagescode. Jetzt aufladen: „Laufzeit aufladen“ (auf „OFFK3Y“ tippen → Ich)." % _datum(ende))
                    _hinweis(b["adr"], "bv", "rot" if stufe <= 3 else "info", titel, text, "erinn-%s-%d-%d" % (gid, int(ende), stufe), laut=stufe <= 3,
                             extra={"k": "erinn", "r": rest, "st": stufe, "d": _datum(int(ende) + 1) if stufe == 3 else _datum(ende)})
                elif -14 <= rest <= -1:
                    zurueck = int(ende) + KURIER_NACHLAUF_TAGE
                    _hinweis(b["adr"], "bv", "rot", "Abgelaufen", "Dein OFFK3Y-Gerät bekommt keine Tagescodes mehr. Zum Weiterbenutzen: „Laufzeit aufladen“ (auf „OFFK3Y“ tippen → Ich). "
                             "Ohne Aufladen wird dein OFFK3Y-Kurier am %s zu einem OFFK3Y ohne Gerät – danach zuerst das OFFK3Y-Gerät neu verbinden, dann aufladen." % _datum(zurueck),
                             "abgel-%s-%d" % (gid, int(ende)), extra={"k": "ab", "d": _datum(zurueck)})
                    if -KURIER_NACHLAUF_TAGE + 1 <= rest <= -KURIER_NACHLAUF_TAGE + 3 and rest != -KURIER_NACHLAUF_TAGE + 1:
                        _hinweis(b["adr"], "bv", "rot", "OFFK3Y-Kurier wird in 3 Tagen zurückgesetzt",
                                 "Am %s wird dein OFFK3Y-Kurier zu einem OFFK3Y ohne Gerät. Jetzt aufladen: „Laufzeit aufladen“ (auf „OFFK3Y“ tippen → Ich)." % _datum(zurueck),
                                 "zurueck3-%s-%d" % (gid, int(ende)), extra={"k": "reset", "r": 3, "d": _datum(zurueck)})
                    if rest == -KURIER_NACHLAUF_TAGE + 1:
                        _hinweis(b["adr"], "bv", "rot", "OFFK3Y-Kurier wird morgen zurückgesetzt",
                                 "Morgen (%s) wird dein OFFK3Y-Kurier zu einem OFFK3Y ohne Gerät. Jetzt aufladen: „Laufzeit aufladen“ (auf „OFFK3Y“ tippen → Ich)." % _datum(zurueck),
                                 "zurueck1-%s-%d" % (gid, int(ende)), extra={"k": "reset", "r": 1, "d": _datum(zurueck)})

                    if _einst("admin_adr") and rest >= -2:
                        benutzt = _json_einst("codes_benutzt")
                        offen = {3: 0, 6: 0, 12: 0}
                        for h, c in _json_einst("codes").items():
                            if h not in benutzt:
                                try: m = int(c.get("m") if isinstance(c, dict) else c)
                                except (TypeError, ValueError): continue
                                offen[m] = offen.get(m, 0) + 1
                        hinweis_admin("info", "Laufzeit abgelaufen",
                                      "Bei einem Gerät ist die Laufzeit abgelaufen – es bekommt keine Tagescodes mehr und verschickt keine QR-Nachrichten. "
                                      "Einzelheiten in der Werkstatt. Offene Aufladecodes: 3 Monate %d · 6 Monate %d · 12 Monate %d." % (offen.get(3, 0), offen.get(6, 0), offen.get(12, 0)),
                                      "admin-abgel-%s-%d" % (gid, int(ende)))

        for gid, s in _json_einst("lizenz").items():
            if _frist_vorbei(gid):
                hinweis_admin("info", "Aktivierungsfrist abgelaufen" if s.get("e") is None else "Nachkauf wartet",
                              "Ein Gerät wartet auf Freigabe – der Kunde muss sich melden. Einzelheiten in der Werkstatt.",
                              "frist-%s-%s" % (gid, s.get("f") if s.get("e") is None else s.get("wb")))

        L = json.loads(_einst("rueck_ev") or "[]")
        if L and _einst("wk_pub"):
            aelteste = int(L[0][1])


            klein = bool(_einst("vorrat"))
            still_h = RUECK_STILL_KLEIN_STUNDEN if klein else RUECK_STILL_STUNDEN
            if time.time() - aelteste > still_h * 3600:
                hinweis_admin("rot", "Rückfilm wird nicht gelesen", "Der Offline-Laptop hat seit über %s keinen Rückfilm quittiert – %s."
                              % ("4 Tagen" if klein else "einem Tag", "Werkstatt starten und den Rückfilm einlesen" if klein else "Kamera und Laptops prüfen"),
                              "rueck-still-%d" % h0)

        if _WACHE.get("tresor") != h0:
            _WACHE["tresor"] = h0
            try:
                _tresore_ablauf()
                _anteile_ablauf()
            except Exception as e:
                _log("Tresor-Ablauf: %s" % type(e).__name__)

def _volumen_pruefen():

    try:
        monat = time.strftime("%Y-%m", time.gmtime())


        v = _WACHE.get("volumen") or json.loads(_einst("volumen") or "{}")
        schreiben = False
        if v.get("m") != monat:
            v = {"m": monat, "b": 0, "w": []}
            schreiben = True
        if volumen_fn:
            v["b"] = int(v.get("b", 0)) + int(volumen_fn() or 0)
        if volumen_arten_fn:
            va = v.get("a") if isinstance(v.get("a"), dict) else {}
            for k, n in (volumen_arten_fn() or {}).items():
                if k in va or len(va) < 200:
                    va[k] = int(va.get(k, 0)) + int(n)
            v["a"] = va
        gemeldet = set(v.get("w", []))

        def warnen(art, anteil, was, stand):
            for stufe in (100, 90, 70):
                if anteil * 100 < stufe:
                    continue
                if art + str(stufe) not in gemeldet:
                    gemeldet.update(art + str(s) for s in (70, 90, 100) if s <= stufe)
                    if stufe >= 100:
                        titel, text = was + " aufgebraucht", ("%s ist aufgebraucht (%s). Jetzt auf bezahlt umstellen – sonst steht OFFK3Y bis Monatsende." % (was, stand))
                    else:
                        titel, text = was + " bei %d %%" % stufe, ("%s ist zu %d %% verbraucht (%s). Rechtzeitig auf bezahlt umstellen." % (was, stufe, stand))
                    hinweis_admin("rot" if stufe >= 90 else "info", titel, text, "vol-%s-%s-%d" % (art, monat, stufe))
                break
        gb = v["b"] / 1e9
        warnen("r", gb / VOLUMEN_GB, "Datenvolumen des Servers", "%.1f von %g GB, eigene Zählung" % (gb, VOLUMEN_GB))
        if sorted(gemeldet) != v.get("w"):
            schreiben = True
        v["w"] = sorted(gemeldet)
        _WACHE["volumen"] = v
        if schreiben or time.time() - _WACHE.get("vol_db", 0) > 6 * 3600:
            _einst("volumen", json.dumps(v)); _WACHE["vol_db"] = time.time()
    except Exception as e:
        _log("Volumen: %s" % e)


_WACHE = {}
def pruefer_starten():
    def lauf():
        while True:
            try:
                pruefen()
            except Exception as e:
                _log("Pruefer: %s" % e)
            _volumen_pruefen()
            time.sleep(1800)
    threading.Thread(target=lauf, daemon=True).start()


def get(weg, abfrage):
    if weg == "/api/tag/update":
        b = abfrage.get("b")
        return 200, update_info(abfrage.get("daten") == "1", int(b) if isinstance(b, str) and b.isdigit() else None)
    if weg == "/api/tag/rueck":
        return 200, rueck_holen()
    if weg == "/api/tag/stand":
        return 200, stand()
    return None


def post(weg, d):
    if weg == "/api/tag/stand":
        adr = d.get("adr")
        return 200, stand(adr if isinstance(adr, str) and len(adr) == 32 else None, d.get("geheim"))
    if weg == "/api/tag/aufladen":
        r = aufladen(str(d.get("adr", "")), str(d.get("geheim", "")), str(d.get("code", ""))[:40])
        return (200 if r["ok"] else 400), r
    if weg == "/api/tag/problem":
        r = problem_melden(str(d.get("adr", "")), str(d.get("geheim", "")), d.get("b64", ""), d.get("b64_admin"), d.get("b64_bild"), d.get("b64_shop"))
        return (200 if r["ok"] else 400), r
    if weg == "/api/tag/nachtrag":
        r = nachtrag_melden(str(d.get("adr", "")), str(d.get("geheim", "")), d.get("b64", ""), d.get("b64_admin"), d.get("b64_shop"))
        return (200 if r["ok"] else 400), r
    if weg == "/api/tag/bestellung":
        r = bestellung_melden(d.get("b64", ""), d.get("b64_admin"), d.get("b64_shop"))
        return (200 if r["ok"] else 400), r
    if weg == "/api/tag/support":
        r = support_melden(d.get("b64", ""), d.get("b64_admin"), d.get("b64_shop"))
        return (200 if r["ok"] else 400), r
    if weg == "/api/tag/widerruf":
        r = widerruf_melden(d.get("b64", ""), d.get("b64_admin"), d.get("b64_shop"))
        return (200 if r["ok"] else 400), r
    if weg == "/api/tag/shop/vorschlag":
        r = shop_vorschlag(d.get("dh", ""), d.get("sig", ""), bool(d.get("lesen")), d.get("codec"), d.get("codec_sig"))
        return (200 if r["ok"] else 400), r
    if weg == "/api/tag/shop/sperren":
        r = shop_sperren(d.get("b", ""), d.get("s", ""))
        return (200 if r["ok"] else 400), r
    if weg == "/api/tag/shop/nachricht":
        r = shop_nachricht(d.get("b", ""), d.get("s", ""), d.get("k", ""), d.get("s2", ""))
        return (200 if r["ok"] else 400), r
    if weg == "/api/tag/shop/rufen":
        r = shop_rufen(str(d.get("was", "")), d.get("t"), d.get("ids"), d.get("sig", ""), d.get("d"))
        return (200 if r["ok"] else 400), r
    if weg == "/api/tag/anmeldung":
        r = anmeldung_melden(str(d.get("adr", "")), str(d.get("geheim", "")), d.get("b64", ""))
        return (200 if r["ok"] else 400), r
    if weg == "/api/tag/geraet_pruefen":
        r = geraet_pruefen(str(d.get("adr", "")), str(d.get("geheim", "")), d.get("gid", ""))
        return (200 if r["ok"] else 400), r
    if weg == "/api/tag/tresor/anlegen":
        r = tresor_anlegen(str(d.get("adr", "")), str(d.get("geheim", "")), str(d.get("a", "")), str(d.get("w", "") or ""), d.get("s"), bool(d.get("_ch")))
        return (200 if r["ok"] else (503 if r.get("server_fehler") else 400)), r
    if weg == "/api/tag/tresor/oeffnen":
        r = tresor_oeffnen(str(d.get("adr", "")), str(d.get("geheim", "")), str(d.get("a", "") or ""), str(d.get("w", "") or ""), bool(d.get("_ch")))
        return (503 if r.get("server_fehler") else 200), r
    if weg.startswith("/api/tag/anteil/"):
        wer = (str(d.get("adr", "")), str(d.get("geheim", "")))
        was = weg[len("/api/tag/anteil/"):]
        r = (anteil_anlegen(*wer, d.get("s")) if was == "anlegen" else anteil_holen(*wer) if was == "holen"
             else anteil_alarm(*wer, d.get("h")) if was == "alarm" else anteil_weg(*wer) if was == "weg" else None)
        return ((503 if r.get("server_fehler") else 200), r) if r else None
    if weg == "/api/tag/kausweis/anmelden":
        r = anmeldung_melden(str(d.get("adr", "")), str(d.get("geheim", "")), d.get("b64", ""), art="aus")
        return (200 if r["ok"] else 400), r
    if weg == "/api/tag/kausweise":
        if not _adr_pruefen(str(d.get("adr", "")), str(d.get("geheim", ""))):
            return 403, {"ok": False}
        ka = _json_einst("kurier_ausweise")


        pw = _liste_pruefwert(ka)
        if str(d.get("e") or "") == pw:
            return 200, {"ok": True, "alle": 1, "gleich": 1, "e": pw}
        return 200, {"ok": True, "alle": 1, "e": pw, "av": {ka_pruefwert(a): ka_verschluesseln(a, b) for a, b in ka.items()}}
    if weg == "/api/tag/ausweis":
        if not _adr_pruefen(str(d.get("adr", "")), str(d.get("geheim", ""))):
            return 403, {"ok": False}
        ga = _json_einst("geraete_ausweise")
        g = [(gh, ga[gh]) for gh, b in _alle_bindungen() if (b or {}).get("adr") == str(d.get("adr", "")) and gh in ga]
        return 200, {"ok": True, "gid": g[0][0] if g else "", "ga": g[0][1] if g else ""}
    if weg == "/api/tag/ksiegel/anfrage":

        v, dg = str(d.get("v", "")), str(d.get("d", "")).lower()
        if not hmac.compare_digest(hashlib.sha256(str(d.get("t", "")).encode()).hexdigest(), KSIEGEL_ANFRAGE_PRUEF):
            return 403, {"ok": False, "fehler": "nicht erlaubt"}
        if not re.fullmatch(r"v[0-9]{6,18}", v) or not re.fullmatch(r"[0-9a-f]{64}", dg):
            return 400, {"ok": False, "fehler": "Anfrage beschädigt"}
        neu = ";".join(re.sub(r"[^A-Za-z0-9_./-]", "", str(x))[:60] for x in (d.get("neu") or [])[:12])[:500]


        inh = str(d.get("inhalt") or "")
        if inh and (len(inh) > KSIEGEL_INHALT_MAX or not re.fullmatch(r"v v[0-9]{6,18}\n(?:[0-9a-f]{64} [A-Za-z0-9_./-]{1,120}\n){1,2000}", inh)):
            return 400, {"ok": False, "fehler": "Dateiliste beschädigt"}
        _rueck_ev(["ksa", v, dg, int(d.get("n") or 0) % 100000, neu] + ([inh] if inh else []))
        return 200, {"ok": True}
    if weg == "/api/tag/asiegel/anfrage":
        v, dg = str(d.get("v", "")), str(d.get("d", "")).lower()
        if not hmac.compare_digest(hashlib.sha256(str(d.get("t", "")).encode()).hexdigest(), KSIEGEL_ANFRAGE_PRUEF):
            return 403, {"ok": False, "fehler": "nicht erlaubt"}
        if not re.fullmatch(r"[A-Z0-9-]{2,16}", v) or not re.fullmatch(r"[0-9a-f]{64}", dg):
            return 400, {"ok": False, "fehler": "Anfrage beschädigt"}
        _rueck_ev(["asa", v, dg])
        return 200, {"ok": True}
    if weg == "/api/tag/briefsiegel/pub":
        return 200, {"ok": bool(_einst("brief_pub")), "pub": _einst("brief_pub") or ""}
    if weg == "/api/tag/asiegel/pub":
        return 200, {"ok": bool(_einst("app_pub")), "pub": _einst("app_pub") or ""}
    if weg == "/api/tag/ksiegel/holen":
        e = _json_einst("ksiegel").get(str(d.get("d", "")).lower())
        return 200, {"ok": bool(e), "sig": (e or {}).get("sig", ""), "v": (e or {}).get("v", "")}
    if weg == "/api/tag/tresor/notfall":
        r = tresor_notfall(str(d.get("adr", "")), str(d.get("geheim", "")), str(d.get("n", "") or ""), str(d.get("p", "") or ""))
        return (200 if r["ok"] else (503 if r.get("server_fehler") else 400)), r
    if weg == "/api/tag/tresor/weg":
        r = tresor_weg(str(d.get("adr", "")), str(d.get("geheim", "")))
        return (200 if r["ok"] else (503 if r.get("server_fehler") else 400)), r
    if weg == "/api/tag/kurier_verloren":
        try:
            roh = K.von_b64u(str(d.get("b64", "")))
        except Exception:
            return 400, {"ok": False, "fehler": "Code beschaedigt"}
        r = kurier_verloren(roh)
        return (200 if r["ok"] else 400), r
    if weg == "/api/tag/alarm":
        try:
            roh = K.von_b64u(str(d.get("b64", "")))
        except Exception:
            return 400, {"ok": False, "fehler": "beschaedigt"}
        r = werkstatt_alarm(roh)
        return (200 if r["ok"] else 400), r
    if weg == "/api/tag/codehaus_alarm":


        if not hmac.compare_digest(hashlib.sha256(str(d.get("t", "")).encode()).hexdigest(), WAECHTER_ALARM_PRUEF):
            _log("Code-Haus-Alarm ohne gueltigen Zugangswert abgewiesen")
            return 403, {"ok": False, "fehler": "nicht erlaubt"}
        grund = re.sub(r"[^\w .,:;/()+=#-]", "", str(d.get("grund", "")))[:160]
        _log("Code-Haus-Alarm: %s" % grund)
        neu = hinweis_admin("rot", "Code-Haus verändert – iPhone-Kurier NICHT öffnen", "Grund: %s" % (grund or "unbekannt"),
                            "codehaus-%d" % (int(time.time()) // 1800))
        return 200, {"ok": True, "neu": bool(neu)}
    if weg == "/api/tag/werkstatt":
        return 200, werkstatt_schluessel()
    if weg == "/api/tag/umzug":
        r = umzug_abfragen(str(d.get("adr", "")), str(d.get("geheim", "")), d.get("adressen") or [])
        return (200 if r["ok"] else 400), r
    if weg == "/api/tag/admin/zugang":
        r = admin_zugang(str(d.get("adr", "")), str(d.get("geheim", "")))
        return (200 if r["ok"] else 400), r
    if weg == "/api/tag/admin/anmelden":
        r = admin_anmelden(d)
        return (200 if r["ok"] else 400), r
    if weg == "/api/tag/admin/rufen":
        r = admin_rufen(d)
        return (200 if r["ok"] else 400), r
    if weg == "/api/tag/hinweise":
        r = hinweise_holen(str(d.get("adr", "")), str(d.get("geheim", "")), d.get("seit", 0), d.get("pub"))
        return (200 if r["ok"] else 400), r
    if weg == "/api/tag/paket":
        try:
            roh = K.von_b64u(str(d.get("b64", "")))
        except Exception:
            return 400, {"ok": False, "fehler": "Paket beschaedigt"}
        if len(roh) > PAKET_MAX:
            return 400, {"ok": False, "fehler": "Paket zu gross"}
        r = paket_annehmen(roh)
        return (200 if r["ok"] else 400), r
    if weg == "/api/tag/update":
        try:
            roh = K.von_b64u(str(d.get("b64", "")))
        except Exception:
            return 400, {"ok": False, "fehler": "Update beschaedigt"}
        if len(roh) > UPDATE_MAX:
            return 400, {"ok": False, "fehler": "Update zu gross"}
        r = update_annehmen(roh)
        return (200 if r["ok"] else 400), r
    if weg == "/api/tag/binden":


        if not _adr_pruefen(str(d.get("adr", "")), str(d.get("geheim", ""))):
            return 400, {"ok": False, "fehler": NEU_LADEN_TEXT}
        r = binden(d.get("code", ""), d.get("adr"), d.get("pub"))
        return (200 if r["ok"] else 400), r
    if weg == "/api/tag/holen":
        r = holen(d.get("adr"), d.get("geheim"))
        return (200 if r["ok"] else 400), r
    if weg == "/api/tag/verloren":
        r = verloren(d.get("adr"), d.get("geheim"), d.get("nachweis") or "")
        return (200 if r["ok"] else 400), r
    if weg == "/api/tag/empfaenger":

        r = empfaenger_pruefen(d.get("adr"), d.get("geheim"), None, None, True, str(d.get("e") or ""))
        return (200 if r["ok"] else 400), r
    return None