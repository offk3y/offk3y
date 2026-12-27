import base64
import ctypes
import hashlib
import hmac
import json
import os
import re
import secrets
import time
import zlib

ART = "OFFK3Y-NOTFALL-1"
ORDNER = "OFFK3Y-NOTFALL"
NAME = "OFFK3Y-Notfallkopie_%s.okn"
NAME_RX = re.compile(r"OFFK3Y-Notfallkopie_\d{4}-\d\d-\d\d_\d{6}\.okn\Z")
DATEI_MAX = 5 * 1024 * 1024
ANHANG_MAX = 20 * 1024 * 1024
KOPIE_MAX = 200 * 1024 * 1024
RUNDEN = 600000
AEND_SPRUNG, LB_SPRUNG, NACHR_SPRUNG = 1000000, 10000, 1000

ONLINE_ZEICHEN = ("offline", "OFFLINE-LAPTOP", "OffKey-Sicherung", "PUNKT_NULL", "OffKey")
LIES_MICH = (
    "OFFK3Y - NOTFALL-KOPIE DES OFFLINE-SERVERS\r\n\r\n"
    "Diesen Stick NIE an einen Rechner mit Internet stecken.\r\n"
    "Das Admin-Passwort nie zusammen mit diesem Stick aufbewahren.\r\n\r\n"
    "Wiederherstellen auf einem neuen Offline-Laptop:\r\n"
    "  1. Laptop wie gewohnt einrichten (2 - EINRICHTEN vom Programm-Stick), Programm-Stick abziehen.\r\n"
    "  2. Diesen Stick einstecken.\r\n"
    "  3. 1 - GROSS STARTEN oeffnen und W (Wiederherstellen) waehlen.\r\n"
    "  4. Kopie auswaehlen und das Admin-Passwort eingeben.\r\n")


class KopieFehler(Exception):
    pass


def _test_laufwerke():

    if os.environ.get("QRK_TEST") != "1":
        return None
    roh = os.environ.get("QRK_NOTFALL_LAUFWERKE")
    return [x for x in roh.split("|") if x] if roh else None


def _laufwerk_name(pfad):
    puffer = ctypes.create_unicode_buffer(261)
    try:
        ok = ctypes.windll.kernel32.GetVolumeInformationW(pfad, puffer, 261, None, None, None, None, 0)
    except (AttributeError, OSError):
        return ""
    return puffer.value if ok else ""


def laufwerke():

    pfade = _test_laufwerke()
    if pfade is None:
        pfade = []
        try:
            k32 = ctypes.windll.kernel32
            k32.SetErrorMode(1)
            maske = k32.GetLogicalDrives()
        except (AttributeError, OSError):
            return []
        system = (os.environ.get("SystemDrive") or "C:")[:1].upper()
        for i in range(26):
            b = chr(65 + i)
            if maske >> i & 1 and b != system and k32.GetDriveTypeW(b + ":\\") in (2, 3):
                pfade.append(b + ":\\")
    aus = []
    for p in pfade:
        try:
            frei = _frei(p)
            online = any(os.path.isdir(os.path.join(p, x)) for x in ONLINE_ZEICHEN)
        except OSError:
            continue
        aus.append({"pfad": p, "name": _laufwerk_name(p), "frei": frei, "online": online})
    return aus


def _frei(p):
    import shutil
    return shutil.disk_usage(p).free


def tresor_schluessel(passwort, salz):

    k = hashlib.pbkdf2_hmac("sha256", passwort.encode("utf-8"), salz, RUNDEN, 64)
    return k[:32], k[32:]


def _unterschluessel(k_enc, k_mac):
    return hmac.new(k_enc, b"OKNK1 enc", hashlib.sha256).digest(), hmac.new(k_mac, b"OKNK1 mac", hashlib.sha256).digest()

def _strom(k, nonce, daten):
    aus = bytearray(len(daten))
    for i in range(0, len(daten), 32):
        block = hmac.new(k, nonce + (i // 32).to_bytes(8, "big"), hashlib.sha256).digest()
        teil = daten[i:i + 32]
        aus[i:i + 32] = (int.from_bytes(teil, "big") ^ int.from_bytes(block[:len(teil)], "big")).to_bytes(len(teil), "big")
    return bytes(aus)


def _mac(k, art, stand, salz, nonce, ct):
    return hmac.new(k, ("%s|%d|" % (art, stand)).encode() + salz + nonce + ct, hashlib.sha256).digest()


def _b(x):
    return base64.b64encode(x).decode("ascii")


def packen(inhalt, dateien, salz, k_enc, k_mac, stand_ms):

    frei = json.loads(json.dumps(inhalt))
    if isinstance(frei.get("werkstatt"), dict):
        frei["werkstatt"]["tage"] = {}
    klar = zlib.compress(json.dumps({"tresor": frei, "dateien": {p: _b(d) for p, d in dateien.items()}}, separators=(",", ":")).encode("utf-8"), 6)
    ke, km = _unterschluessel(k_enc, k_mac)
    nonce = secrets.token_bytes(16)
    ct = _strom(ke, nonce, klar)
    return json.dumps({"art": ART, "stand": int(stand_ms), "salz": _b(salz), "nonce": _b(nonce), "chiffrat": _b(ct),
                       "mac": _b(_mac(km, ART, int(stand_ms), salz, nonce, ct))}).encode("ascii")
def _huelle(roh):
    try:
        h = json.loads(roh.decode("ascii"))
        if h["art"] != ART or type(h["stand"]) is not int:
            raise ValueError
        return h["stand"], *(base64.b64decode(h[x], validate=True) for x in ("salz", "nonce", "chiffrat", "mac"))
    except (ValueError, KeyError, TypeError):
        raise KopieFehler("Das ist keine lesbare Notfall-Kopie (beschädigt oder unvollständig).")


def entpacken(roh, passwort=None, schluessel=None):

    stand, salz, nonce, ct, mac = _huelle(roh)
    if schluessel and schluessel[0] == salz:
        k_enc, k_mac = schluessel[1], schluessel[2]
    elif passwort:
        k_enc, k_mac = tresor_schluessel(passwort, salz)
    else:
        raise KopieFehler("Admin-Passwort dieser Kopie fehlt.")
    ke, km = _unterschluessel(k_enc, k_mac)
    if not hmac.compare_digest(_mac(km, ART, stand, salz, nonce, ct), mac):
        raise KopieFehler("Admin-Passwort falsch – oder die Kopie ist beschädigt.")
    d = zlib.decompressobj()
    klar = json.loads(d.decompress(_strom(ke, nonce, ct), KOPIE_MAX).decode("utf-8"))
    if not isinstance(klar["tresor"].get("werkstatt"), dict) or "ws_d" not in klar["tresor"]["werkstatt"]:
        raise KopieFehler("In dieser Kopie steckt kein vollständiger Tresor.")
    return {"stand": stand, "inhalt": klar["tresor"], "dateien": {p: base64.b64decode(x) for p, x in klar["dateien"].items()},
            "salz": salz, "k_enc": k_enc, "k_mac": k_mac}


def ordner_lesen(ordner):

    aus, gross, summe = {}, [], 0
    for wurzel, _, namen in os.walk(ordner):
        for n in sorted(namen):
            p = os.path.join(wurzel, n)
            rel = os.path.relpath(p, ordner).replace("\\", "/")
            if os.path.getsize(p) > DATEI_MAX:
                gross.append(rel)
                continue
            with open(p, "rb") as f:
                aus[rel] = f.read()
            summe += len(aus[rel])
            if summe > ANHANG_MAX:
                raise KopieFehler("Der Schlüssel-Ordner %s ist unerwartet groß – bitte Claude Bescheid sagen." % ordner)
    return aus, gross


def ordner_schreiben(ordner, dateien):

    wurzel, n = os.path.realpath(ordner), 0
    ziele = []
    for rel, daten in dateien.items():
        ziel = os.path.realpath(os.path.join(wurzel, *rel.split("/")))
        if not ziel.startswith(wurzel + os.sep) or ":" in rel or "\\" in rel:
            raise KopieFehler("Die Kopie enthält einen unerlaubten Dateinamen.")
        ziele.append((ziel, daten))
    for ziel, daten in ziele:
        if os.path.exists(ziel):
            with open(ziel, "rb") as f:
                if f.read() == daten:
                    continue
            os.replace(ziel, ziel + ".vorher_" + time.strftime("%Y-%m-%d_%H%M%S"))
        os.makedirs(os.path.dirname(ziel), exist_ok=True)
        _sicher_schreiben(ziel, daten)
        n += 1
    return n


def _sicher_schreiben(ziel, daten):
    tmp = ziel + ".tmp"
    with open(tmp, "wb") as f:
        f.write(daten)
        f.flush()
        os.fsync(f.fileno())
    os.replace(tmp, ziel)


def kopie_schreiben(laufwerk, inhalt, ordner, salz, k_enc, k_mac, stand_ms):

    lw = next((x for x in laufwerke() if x["pfad"] == laufwerk), None)
    if not lw:
        raise KopieFehler("Dieser Stick ist nicht mehr da – einstecken und nochmal suchen.")
    if lw["online"]:
        raise KopieFehler("Das ist der Programm-Stick – der geht auch an den Online-PC. Bitte einen eigenen Stick nur für die Notfall-Kopie nehmen.")
    try:
        dateien, gross = ordner_lesen(ordner)
    except OSError as e:
        raise KopieFehler("Der Schlüssel-Ordner %s lässt sich nicht lesen (%s)." % (ordner, e.strerror or type(e).__name__))
    roh = packen(inhalt, dateien, salz, k_enc, k_mac, stand_ms)
    if lw["frei"] < len(roh) + 1024 * 1024:
        raise KopieFehler("Auf dem Stick ist zu wenig Platz.")
    ziel_ordner = os.path.join(laufwerk, ORDNER)
    name = NAME % time.strftime("%Y-%m-%d_%H%M%S", time.localtime(stand_ms / 1000))
    ziel = os.path.join(ziel_ordner, name)
    try:
        os.makedirs(ziel_ordner, exist_ok=True)
        _sicher_schreiben(ziel, roh)
        with open(ziel, "rb") as f:
            gelesen = f.read()
        if gelesen != roh or entpacken(gelesen, schluessel=(salz, k_enc, k_mac))["dateien"] != dateien:
            raise KopieFehler("Die Kopie ließ sich nicht fehlerfrei zurücklesen – bitte einen anderen Stick nehmen. Die alte Kopie ist noch da.")
        _sicher_schreiben(os.path.join(ziel_ordner, "LIES MICH.txt"), LIES_MICH.encode("ascii"))
        for alt in os.listdir(ziel_ordner):
            if NAME_RX.match(alt) and alt != name:
                os.remove(os.path.join(ziel_ordner, alt))
    except OSError as e:
        raise KopieFehler("Der Stick lässt sich nicht beschreiben (%s)." % (e.strerror or type(e).__name__))
    return {"laufwerk": laufwerk, "stick": lw["name"], "datei": name, "bytes": len(roh), "schluessel": len(dateien), "zu_gross": gross}


def kopien_suchen():

    aus = []
    for lw in laufwerke():
        o = os.path.join(lw["pfad"], ORDNER)
        try:
            namen = os.listdir(o)
        except OSError:
            continue
        for n in namen:
            if not NAME_RX.match(n):
                continue
            p = os.path.join(o, n)
            try:
                stand = _huelle(_lesen(p))[0]
            except (KopieFehler, OSError):
                stand = None
            aus.append({"pfad": p, "laufwerk": lw["pfad"], "stick": lw["name"], "datei": n, "stand": stand})
    return sorted(aus, key=lambda x: -(x["stand"] or 0))


def _lesen(pfad):
    if os.path.getsize(pfad) > KOPIE_MAX:
        raise KopieFehler("Diese Datei ist zu groß für eine Notfall-Kopie.")
    with open(pfad, "rb") as f:
        return f.read()

def kopie_oeffnen(pfad, passwort=None, schluessel=None):

    if not any(x["pfad"] == pfad for x in kopien_suchen()):
        raise KopieFehler("Diese Kopie ist nicht mehr da – Stick einstecken und nochmal suchen.")
    try:
        return entpacken(_lesen(pfad), passwort, schluessel)
    except OSError as e:
        raise KopieFehler("Der Stick lässt sich nicht lesen (%s)." % (e.strerror or type(e).__name__))


def startklar(inhalt, stand_ms, tag_kopie, tag_heute):

    w = inhalt["werkstatt"]
    w["tage"] = {}
    w["tw_tag"] = tag_heute
    w["aenderung"] = int(w.get("aenderung") or 0) + AEND_SPRUNG + max(0, int(time.time() * 1000) - stand_ms) // 10
    w.pop("paket_aenderung", None)
    w["nachricht_nr"] = int(w.get("nachricht_nr") or 0) + NACHR_SPRUNG
    w["nachrichten"] = [x for x in w.get("nachrichten") or [] if x.get("art") not in (5, 9)]
    lb = w.get("logbuch")
    if lb:
        lb["z"] = int(lb.get("z") or 0) + LB_SPRUNG
        lb["neu"] = {a: lb["z"] for a in lb.get("b") or {}}
        lb.pop("fehl", None)
    w["wher"] = {"k": "w" + secrets.token_hex(8), "ab": int(tag_kopie), "stand": int(stand_ms), "zeit": int(time.time() * 1000),
                 "offen": True, "zurueck": {}, "fehlt": []}
    w["notfall"] = {"zeit": int(stand_ms), "stick": "", "datei": ""}
    w.setdefault("ereignisse", []).append(time.strftime("%d.%m. %H:%M:%S") + "  WIEDERHERGESTELLT aus der Notfall-Kopie vom "
                                          + time.strftime("%d.%m.%Y %H:%M", time.localtime(stand_ms / 1000)))
    return inhalt
