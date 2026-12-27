import base64
import contextlib
import datetime
import hashlib
import hmac
import json
import os
import re
import secrets
import time

import notfall_kopie as NK
import tag_krypto as K

TAG_MS = 86400000
TAG_VERSATZ_MS = 0
LAUFZEIT_STANDARD_MONATE = 3
LAUFZEIT_STUFEN = (3, 6, 12)
AKTIVIERUNG_FRIST_MONATE = 2
CODES_MAX_AUF_EINMAL = 100
REG_TAGE = 30
EPOCH_H = 490896
ENDE_H = 60000
TEST_HANDYS_MAX = 5000

_tresor = None
_sperre = None
TEST = False

def init(tresor, sperre, test):
    global _tresor, _sperre, TEST
    _tresor, _sperre, TEST = tresor, sperre, bool(test)
    with _sperre:
        w = tresor.inhalt.setdefault("werkstatt", {})
        neu = "wk_d" not in w
        if neu:
            wk_d, wk_pub = K.schluesselpaar()
            ws_d, ws_pub = K.schluesselpaar()
            w.update({"wk_d": "%064x" % wk_d, "wk_pub": K.b64u(wk_pub), "ws_d": "%064x" % ws_d, "ws_pub": K.b64u(ws_pub),
                      "erstellt": time.strftime("%d.%m.%Y %H:%M")})
        if "app_d" not in w:
            app_d, app_pub = K.schluesselpaar()
            w.update({"app_d": "%064x" % app_d, "app_pub": K.b64u(app_pub)})
            neu_app = True
        else:
            neu_app = False
        if "brief_d" not in w:
            brief_d, brief_pub = K.schluesselpaar()
            w.update({"brief_d": "%064x" % brief_d, "brief_pub": K.b64u(brief_pub)})
        w.setdefault("geraete", {})
        w.setdefault("tage", {})
        w.setdefault("freigaben", {})
        w.setdefault("ereignisse", [])
        w.setdefault("codes", {})
        w.setdefault("rueck", {})
        w.setdefault("online", {"nr": 0})
        w.setdefault("auftraege", [])
        if "ks_alle" not in w:
            w["ks_alle"] = [{"v": x["v"], "d": x["d"], "tag": x.get("tag", 0)} for x in (w.get("ks_sig") or []) if not str(x.get("v", "")).startswith("APP-")]
            if w.get("ks_stand") and not any(x["v"] == w["ks_stand"]["v"] for x in w["ks_alle"]):
                w["ks_alle"].append({"v": w["ks_stand"]["v"], "d": w["ks_stand"]["d"], "tag": 0})
        if "logbuch" not in w:
            for adr_l, e_l in sorted((w.get("ausweise_k") or {}).items(), key=lambda x: int(x[1].get("tag") or 0)):
                if len(str(e_l.get("pub") or "")) == 130:
                    logbuch_eintragen(w, adr_l, e_l["pub"], int(e_l.get("tag") or 0))
            w.setdefault("logbuch", {"b": {}, "neu": {}, "z": 0})
        for gid, g in w["geraete"].items():
            if "bis" not in g:
                g["bis"] = plus_monate((int(time.time() * 1000) - TAG_VERSATZ_MS) // TAG_MS, LAUFZEIT_STANDARD_MONATE)
            _lizenz_umstellen(g)
            for alt in ("ms_d", "ms", "ms_t", "ms_adm"):
                g.pop(alt, None)
        if TEST:
            w.setdefault("offset_tage", 0)
        else:
            w.pop("offset_tage", None)
        if neu:
            _log("Werkstatt-Schluessel neu angelegt (im Tresor)")
        if neu_app:
            _log("App-Schluessel neu angelegt (im Tresor) - oeffentlich: %s" % w["app_pub"])
        tresor.speichern()

    return neu






def W():
    return _tresor.inhalt["werkstatt"]


def _speichern(aenderung=True):

    if aenderung:
        W()["aenderung"] = int(W().get("aenderung") or 0) + 1
    _tresor.speichern()


def _log(text):
    e = W().setdefault("ereignisse", [])
    e.append(time.strftime("%d.%m. %H:%M:%S") + "  " + text)
    del e[:-80]

def jetzt_ms():
    return int(time.time() * 1000) + (int(W().get("offset_tage", 0)) * TAG_MS if TEST else 0)


def heute():
    return (jetzt_ms() - TAG_VERSATZ_MS) // TAG_MS


def tag_datum(tag):

    return datetime.date(1970, 1, 1) + datetime.timedelta(days=max(0, min(int(tag), 2000000)))


def _ev_sauber(ev):

    for x in ev[1:]:
        if isinstance(x, bool) or isinstance(x, float):
            return False
        if isinstance(x, int) and not (0 <= x <= 10000000):
            return False
        if isinstance(x, str) and x.isdigit() and len(x) > 8:
            return False
    if ev[0] in ("falsch", "problem", "anm", "nachtrag"):
        a = str(ev[1] if ev[0] in ("problem", "anm", "nachtrag") else (ev[2] if len(ev) > 2 else ""))
        if not re.fullmatch(r"[0-9a-f]{32}", a):
            return False
    return True


def plus_monate(tag, monate):

    d = tag_datum(tag)
    m = d.month - 1 + int(monate)
    j, m = d.year + m // 12, m % 12 + 1
    letzter = (datetime.date(j + (m == 12), m % 12 + 1, 1) - datetime.timedelta(days=1)).day
    return (datetime.date(j, m, min(d.day, letzter)) - datetime.date(1970, 1, 1)).days


def wk_pub_b64u():
    return W()["wk_pub"]

def ws_pub_b64u():
    return W()["ws_pub"]




def _lizenz_umstellen(g):

    if "gekauft" in g:
        return
    m = int(g.get("monate") or 0)
    if m > 0:
        g.update({"tarif": m if m in LAUFZEIT_STUFEN else LAUFZEIT_STANDARD_MONATE, "gekauft": m, "onr": 0})
    else:
        g.update({"tarif": LAUFZEIT_STANDARD_MONATE, "gekauft": 0, "onr": 1})
    g.setdefault("frist", plus_monate(int(g.get("reg_tag") or 0), AKTIVIERUNG_FRIST_MONATE))
    g.pop("monate", None)

def kurier_ausweis_mac(wk_d, adr, pub_hex):

    z = K.ecdh(wk_d, bytes.fromhex(pub_hex))
    k = hashlib.sha256(b"OKKR1 k" + z).digest()
    return hmac.new(k, ("OKKR1|" + adr + "|" + pub_hex).encode(), hashlib.sha256).hexdigest()[:32]

def kurier_ausweis_unterschreiben(w, adr, pub_hex, quelle):

    tg = heute()
    sig = K.ecdsa_signieren(int(w["ws_d"], 16), b"OKKA1" + bytes.fromhex(adr) + bytes.fromhex(pub_hex) + tg.to_bytes(4, "big"))
    w.setdefault("ausweise_k", {})[adr] = {"pub": pub_hex, "tag": tg, "sig": K.b64u(sig), "quelle": quelle, "zeit": jetzt_ms()}
    w.get("ausweis_pruefen", {}).pop(adr, None)
    logbuch_eintragen(w, adr, pub_hex, tg)
    _log("Kurier-Ausweis %s... unterschrieben (%s)" % (adr[:8], quelle))




LB_MAX = 1000
LB_LEER = hashlib.sha256(b"\x02OKLB1-leer").digest()


def lb_kh(pub_hex):
    return hashlib.sha256(bytes.fromhex(pub_hex)).hexdigest()[:32]
def lb_blatt(adr, eintraege):
    return adr + "|" + ",".join("%s:%d" % (kh, int(tg)) for kh, tg in eintraege)

def lb_wurzel(blaetter):

    ebene = [hashlib.sha256(b"\x00" + b.encode("utf-8")).digest() for b in blaetter]
    if not ebene:
        return LB_LEER
    while len(ebene) > 1:
        ebene = [hashlib.sha256(b"\x01" + ebene[i] + ebene[i + 1]).digest() if i + 1 < len(ebene) else ebene[i]
                 for i in range(0, len(ebene), 2)]
    return ebene[0]


def logbuch_eintragen(w, adr, pub_hex, tg):

    lb = w.setdefault("logbuch", {"b": {}, "neu": {}, "z": 0})
    e = lb["b"].setdefault(adr, [])
    kh = lb_kh(pub_hex)
    if e and e[-1][0] == kh:
        return
    e.append([kh, int(tg)])
    lb["z"] = int(lb.get("z") or 0) + 1
    lb["neu"][adr] = lb["z"]


def _logbuch_bloecke(w, ws_d, tag):

    lb = w.get("logbuch") or {}
    if not lb.get("b"):
        return []
    adrs = sorted(lb["b"])
    wurzel = lb_wurzel([lb_blatt(a, lb["b"][a]) for a in adrs])
    kopf = int(tag).to_bytes(4, "big") + len(adrs).to_bytes(4, "big") + wurzel + (int(lb.get("z") or 0) & 0xFFFFFFFF).to_bytes(4, "big")
    bl = [(b"KLBK", kopf + K.ecdsa_signieren(ws_d, b"OKLB1" + kopf))]
    for a in sorted(lb.get("neu") or {}, key=lambda x: lb["neu"][x])[:LB_MAX]:
        bl.append((b"KLBB", lb_blatt(a, lb["b"][a]).encode("utf-8")))
    return bl


def _logbuch_quittung(w, tag, ok, z):

    lb = w.get("logbuch")
    if not lb:
        return
    neu = lb.setdefault("neu", {})
    if ok:
        for a in [a for a, v in neu.items() if int(v) <= int(z)]:
            neu.pop(a, None)
        lb["quitt"] = {"tag": int(tag), "zeit": jetzt_ms()}
        lb.pop("fehl", None)
    else:
        lb["fehl"] = {"tag": int(tag), "zeit": jetzt_ms()}
        if len([a for a, v in neu.items() if int(v) <= int(z)]) <= LB_MAX:
            zn = int(lb.get("z") or 0)
            for a in lb.get("b") or {}:
                neu.setdefault(a, zn)
            _log("Schluessel-Logbuch: Server-Wurzel passt nicht (Tag %d) - alle %d Blaetter werden neu geschickt" % (int(tag), len(lb.get("b") or {})))




FAHRT_MAX = 400
FAHRT_KONF_ALT_S = 36 * 3600


def _ks_bekannt(w, v, d):

    return any(str(x.get("v")) == str(v) and str(x.get("d")) == str(d) for x in (w.get("ks_alle") or []) + (w.get("ks_sig") or []))
def fahrt_annehmen(w, tag, b):
    f = w.setdefault("fahrten", [])
    if any(int(x.get("t") or 0) == int(b.get("t") or 0) for x in f[-10:]):
        return False
    alarm, konf = [], str(b.get("konf") or "")
    if not konf.startswith("OK "):
        alarm.append("Selbstprüfung meldet: " + (re.sub(r"[^\w .,:;/()+=#|-]", "", konf)[:160] or "nichts"))
    elif int(b.get("konf_alt") or 0) > FAHRT_KONF_ALT_S:
        alarm.append("Selbstprüfung seit %d Std. nicht gelaufen" % (int(b["konf_alt"]) // 3600))
    if not _ks_bekannt(w, b.get("v"), b.get("d")):
        alarm.append("Server meldet Kurier-Fassung %s, die dieser Medion nie unterschrieben hat" % str(b.get("v"))[:20])
    e = dict(b, tag=int(tag), ein=jetzt_ms(), alarm=alarm)
    e["abw"] = (b.get("abw") or [])[:20]
    f.append(e)
    del f[:-FAHRT_MAX]
    if alarm:
        fa = w.setdefault("fahrt_alarm", [])
        fa.append({"zeit": jetzt_ms(), "tag": int(tag), "text": "; ".join(alarm)})
        del fa[:-50]
        _log("Fahrtenschreiber: " + "; ".join(alarm))
    return True


def _fahrt_uebersicht(w):
    f = w.get("fahrten") or []
    letzt = f[-1] if f else None
    rz = int(w["rueck"].get("zuletzt") or 0)
    fehlt = 0
    if letzt and rz and rz - int(letzt.get("ein") or 0) > 3 * TAG_MS:
        fehlt = int((rz - int(letzt["ein"])) // TAG_MS)
    lb = w.get("logbuch") or {}
    return {"fahrt": ({k: letzt.get(k) for k in ("v", "konf", "abw_n", "abw", "ein", "tag", "alarm", "start")} if letzt else None),
            "fahrt_n": len(f), "fahrt_alarm": w.get("fahrt_alarm") or [], "fahrt_fehlt": fehlt,
            "logbuch": {"n": len(lb.get("b") or {}), "offen": len(lb.get("neu") or {}), "quitt": lb.get("quitt"), "fehl": lb.get("fehl")},
            "rueck_fremd": w["rueck"].get("fremd")}


def fahrt_gesehen(was):

    with _sperre:
        w = W()
        if was == "fremd":
            w["rueck"].pop("fremd", None)
        else:
            w.pop("fahrt_alarm", None)
        _log("Gesehen: %s" % ("Eingangsschleuse" if was == "fremd" else "Fahrtenschreiber-Alarm"))
        _speichern(aenderung=False)
        return True




AUSWEIS_VORGESCHICHTE_STUNDEN = 12


AUSWEIS_AUTOMATISCH = False
def anm_erste_nr(anm):
    return str((anm or {}).get("nr_erst") or (anm or {}).get("nr") or "")
def nr20(text):

    return K.nummer_normal(re.split("[–-]", str(text or ""))[0]) or ""
def ausweis_vorgeschichte(anm, adr, pub_hex):

    if not AUSWEIS_AUTOMATISCH:
        return False
    if not anm or anm.get("adr") != adr or anm.get("abw"):
        return False
    erst = nr20(anm_erste_nr(anm))
    if not erst or erst != K.sicherheitsnummer(adr, pub_hex):
        return False
    seit = int(anm.get("nr_erst_zeit") or anm.get("erste") or 0)
    return seit > 0 and jetzt_ms() - seit >= AUSWEIS_VORGESCHICHTE_STUNDEN * 3600000


def anm_abw_gesehen(kk):

    with _sperre:
        e = (W().get("anmeldungen") or {}).get(str(kk))
        if not e or not e.get("abw_offen"):
            return False
        e["abw_offen"] = False
        _speichern(aenderung=False)
        return True


def kurier_ausweis_entscheiden(adr, ja):

    with _sperre:
        w = W()
        e = (w.get("ausweis_pruefen") or {}).get(str(adr))
        if not e:
            return False
        if ja:
            kurier_ausweis_unterschreiben(w, str(adr), e["pub"], "Werkstatt")
        else:
            w["ausweis_pruefen"].pop(str(adr), None)
        _speichern(aenderung=bool(ja))
        return True


def geraet_ausweis(gid):
    w = W()
    g = w["geraete"].get(str(gid))
    if not g:
        return ""
    if not g.get("ga"):
        daten = bytes.fromhex(gid) + K.von_b64u(g["enc"]) + K.von_b64u(g["sig"])
        g["ga"] = K.b64u(K.ecdsa_signieren(int(w["ws_d"], 16), b"OKGA1" + daten))
    return g["ga"]


def geraet_registrieren(enc_b64u, sig_b64u, name, handy="", q=False):

    with _sperre:
        enc, sig = K.von_b64u(enc_b64u), K.von_b64u(sig_b64u)
        K.pub_lesen(enc)
        K.pub_lesen(sig)
        gid = K.gid_von(enc, sig).hex()
        if gid not in W()["geraete"]:


            frist = plus_monate(heute(), AKTIVIERUNG_FRIST_MONATE)
            W()["geraete"][gid] = {"enc": enc_b64u, "sig": sig_b64u, "name": str(name)[:40], "reg": jetzt_ms(),
                                   "reg_tag": heute(), "gesperrt": False, "frist": frist,
                                   "tarif": LAUFZEIT_STANDARD_MONATE, "gekauft": LAUFZEIT_STANDARD_MONATE, "onr": 0,
                                   "bis": plus_monate(frist, LAUFZEIT_STANDARD_MONATE),
                                   "handy": " ".join(str(handy or "").split())[:100]}
            _log("Geraet registriert: %s (%s), aktivierbar bis %s, dann %d Monate" % (gid, str(name)[:40],
                 tag_datum(frist).strftime("%d.%m.%Y"), LAUFZEIT_STANDARD_MONATE))
            wl = _warteliste()
            v = wl.pop(0) if wl else None
            if v:
                g, m = W()["geraete"][gid], int(v.get("tarif") or LAUFZEIT_STANDARD_MONATE)
                g.update({"tarif": m, "gekauft": m, "bis": plus_monate(frist, m)})
                if v.get("adr"):
                    g["res"] = v["adr"]
                if v.get("kunde"):
                    g["kunde"] = v["kunde"]
                _log("Vorbereitung uebernommen: %s - %sTarif %d Monate%s (noch %d in der Warteliste)" % (
                    gid, (v["kunde"] + ", ") if v.get("kunde") else "", m, ", nur OFFK3Y %s..." % v["adr"][:8] if v.get("adr") else "", len(wl)))
            _speichern()
        g = W()["geraete"][gid]
        if q and not g.get("qw_ok"):
            if not g.get("qw"):
                g["qw"] = K.b64u(secrets.token_bytes(32))
            g["qw_ok"] = True
            W()["tw_tag"] = heute()
            _log("Quanten-Schutz beim Einrichten: %s" % gid)
            _speichern()
        return gid




QR_MARKE = b"OKQS1"
QR_ANMELDUNG_MAX = 2000


def codec_paket():

    return {"start_stunde": EPOCH_H, "b": 0, "ende": ENDE_H, "stunde": jetzt_ms() // 3600000 - EPOCH_H,
            "saat": "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA",
            "tagmodus": True, "werkstatt": wk_pub_b64u(), "tag_versatz_ms": TAG_VERSATZ_MS}
def qr_unterschrieben(inhalt):
    koerper = QR_MARKE + json.dumps(inhalt, separators=(",", ":"), ensure_ascii=False).encode("utf-8")
    with _sperre:
        ws_d = int(W()["ws_d"], 16)
    roh = koerper + K.ecdsa_signieren(ws_d, koerper)
    return {"ok": True, "b64": K.b64u(roh), "bytes": len(roh), "sha": hashlib.sha256(roh).hexdigest()}

def qr_paket():
    return qr_unterschrieben({"art": "schluessel", "p": codec_paket()})


def _qr_anmeldung_lesen(b64):

    roh = K.von_b64u(str(b64 or ""))
    if not 0 < len(roh) <= QR_ANMELDUNG_MAX:
        raise ValueError("Groesse")
    d = json.loads(roh.decode("utf-8"))
    if not isinstance(d, dict) or d.get("art") != "anmeldung":
        raise ValueError("Art")
    enc, sig = K.von_b64u(str(d.get("enc", ""))), K.von_b64u(str(d.get("sig", "")))
    K.pub_lesen(enc)
    K.pub_lesen(sig)
    return d, enc, sig


def qr_geraet(b64):

    try:
        d, _enc, _sig = _qr_anmeldung_lesen(b64)
    except Exception:
        return None, "Anmelde-Code beschädigt – bitte das iPhone nochmal vor die Kamera halten."
    gid_b = K.gid_von(_enc, _sig).hex()
    with _sperre:
        g_alt = W()["geraete"].get(gid_b)
        if g_alt is not None:


            _log("Geraet %s per QR erneut gemeldet - schon angemeldet, Antwort ohne Geheimnisse" % gid_b[:8])
            antwort = {"art": "antwort", "gid": gid_b, "res": g_alt.get("res") or "", "kunde": g_alt.get("kunde") or "", "tarif": int(g_alt.get("tarif") or 0)}
            name = g_alt.get("kunde") or g_alt.get("name") or ""
            _speichern(aenderung=False)
    if g_alt is not None:
        erg = qr_unterschrieben(antwort)
        erg.update({"gid": gid_b, "name": name, "bekannt": True})
        return erg, None
    try:
        gid = geraet_registrieren(str(d.get("enc", "")), str(d.get("sig", "")), str(d.get("name", "")), str(d.get("handy", "")), q=True)
    except Exception:
        return None, "Anmeldung abgelehnt – das ist kein gültiger Anmelde-Code eines OFFK3Y-Geräts."
    with _sperre:
        _log("Geraet %s per QR angemeldet" % gid[:8])
        g = W()["geraete"].get(gid, {})
        geraet_ausweis(gid)
        _speichern(aenderung=False)
        antwort = {"art": "antwort", "gid": gid, "res": g.get("res") or "", "kunde": g.get("kunde") or "", "tarif": int(g.get("tarif") or 0)}
        if g.get("qw"):
            antwort["qw"] = g["qw"]


        antwort["ga"] = g.get("ga") or ""
        name = g.get("kunde") or g.get("name") or ""
    erg = qr_unterschrieben(antwort)
    erg.update({"gid": gid, "name": name})
    return erg, None




def quanten_qr(gid):
    with _sperre:
        g = W()["geraete"].get(str(gid))
        if not g:
            return None, "Gerät nicht gefunden"
        if g.get("gesperrt"):
            return None, "Gerät ist gesperrt"
        if not g.get("qw"):
            g["qw"] = K.b64u(secrets.token_bytes(32))
            g["qw_ok"] = False
            _speichern(False)
        return K.quanten_qr(bytes.fromhex(str(gid)), K.von_b64u(g["qw"])), None

ADMIN_MARKE = b"OKADM1"
def admin_code(gid):
    with _sperre:
        w = W()
        gid = str(gid or "").lower()
        g = w["geraete"].get(gid) if re.fullmatch(r"[0-9a-f]{16}", gid) else None
        if not g:
            return None, "Gerät nicht gefunden"
        if g.get("gesperrt"):
            return None, "Gerät ist gesperrt"
        koerper = bytes.fromhex(gid) + int(jetzt_ms() // 3600000).to_bytes(4, "big")
        sig = K.ecdsa_signieren(int(w["ws_d"], 16), ADMIN_MARKE + koerper)
        _log("Admin-Code gezeigt fuer Geraet %s" % gid[:8])
        _speichern(aenderung=False)
    return "OKADM1." + K.b64u(koerper) + "." + K.b64u(sig), None


def _quanten_offen(w):
    return [gid for gid, g in w["geraete"].items() if not g.get("gesperrt") and not g["name"].startswith("Test-Handy") and not g.get("qw_ok")]


def quanten_bestaetigen(gid, zahl):
    with _sperre:
        w = W()
        g = w["geraete"].get(str(gid))
        z = re.sub(r"[^0-9]", "", str(zahl or ""))
        if not g or not g.get("qw"):
            return None, "Erst den Quanten-QR für dieses Gerät zeigen"
        if g.get("qw_ok"):
            return {"alle": not _quanten_offen(w), "neu": False}, None
        if len(z) != 6 or not hmac.compare_digest(z, K.quanten_pruefzahl(K.von_b64u(g["qw"]))):
            _log("Quanten-Pruefzahl FALSCH fuer %s" % gid)
            return None, "Prüfzahl stimmt nicht – QR am Gerät nochmal scannen und die neue Zahl eingeben."
        g["qw_ok"] = True
        w["tw_tag"] = heute()
        _log("Quanten-Schutz eingerichtet: %s (%s)" % (gid, g["name"]))
        neu = _quanten_abschluss(w)
        _speichern()
        return {"alle": not _quanten_offen(w), "neu": neu}, None


def _quanten_abschluss(w):

    if w.get("quanten_alle") is not None or _quanten_offen(w) or not any(g.get("qw_ok") for g in w["geraete"].values()):
        return False
    h = heute()
    weg = [t for t in w["tage"] if int(t) > h]
    for t in weg:
        del w["tage"][t]
    w["quanten_alle"] = h
    _log("ALLE GERAETE QUANTENSICHER - %d Tagesschluessel der Zukunft neu gewuerfelt; Tagespaket heute noch zum Server bringen" % len(weg))
    return True




def kurier_adr_aus(text):
    t = str(text or "").strip()[:4000]
    n = K.nummer_normal(t)
    if n:
        return n
    m = re.search(r"BVK1\.([0-9a-fA-F]{32})\.", t + ".")
    if m:
        return m.group(1).lower()
    m = re.search(r"QRKK2\.([A-Za-z0-9_-]+)", t)
    if m:
        try:
            b = K.von_b64u(m.group(1))
        except Exception:
            return None
        if len(b) >= 2 and b[0] == 2 and len(b) == 2 + b[1] + 130 + 81:
            return b[2 + b[1] + 130:2 + b[1] + 146].hex()
        return None
    return t.lower() if re.fullmatch(r"[0-9a-fA-F]{32}", t) else None


KEIN_KURIER_CODE = ("Das ist keine Sicherheitsnummer (20 Ziffern + Prüfziffer) und kein OFFK3Y-Code. Im OFFK3Y des Käufers: Kontakte → „Mein Code“ – "
                    "die Sicherheitsnummer darunter samt letzter Ziffer eintragen (oder ein Foto des Codes).")

NUMMER_FALSCH = "Nummer stimmt nicht – bitte nochmal prüfen (Tippfehler oder Zahlendreher)"
NUMMER_OHNE_PRUEF = "Bitte die ganze Nummer mit der letzten Ziffer (Prüfziffer) eingeben"


def luhn_ziffer(ziffern):

    s = 0
    for i, c in enumerate(reversed(str(ziffern))):
        d = int(c)
        if i % 2 == 0:
            d *= 2
            if d > 9:
                d -= 9
        s += d
    return (10 - s % 10) % 10


def kurier_adr_pruefen(text):

    t = str(text or "").strip()[:4000]
    if re.fullmatch(r"[\d\s\-–—]+", t):
        z = re.sub(r"\D", "", t)
        if len(z) == 21:
            if luhn_ziffer(z[:20]) != int(z[20]):
                return None, NUMMER_FALSCH
            return K.nummer_normal(z[:20]), None
        if len(z) == 20:
            return None, NUMMER_OHNE_PRUEF
    adr = kurier_adr_aus(t)
    return (adr, None) if adr else (None, KEIN_KURIER_CODE)


WARTELISTE_MAX = 200


def _warteliste():

    w = W()
    wl = w.setdefault("warteliste", [])
    alt = w.pop("vorbereitung", None)
    if alt:
        e = {"id": secrets.token_hex(4), "kunde": "", "tarif": int(alt.get("tarif") or LAUFZEIT_STANDARD_MONATE),
             "adr": alt.get("adr") or "", "zeit": alt.get("zeit") or jetzt_ms()}
        wl.insert(0, e)
    return wl

def kunde_sauber(text):

    return re.sub(r"\s+", " ", re.sub(r"[\x00-\x1f\x7f]", " ", str(text or ""))).strip()[:40]


def vorbereitung_setzen(tarif, code, kunde=""):

    with _sperre:
        try:
            m = int(tarif)
        except (TypeError, ValueError):
            m = 0
        if m not in LAUFZEIT_STUFEN:
            return None, "Tarif 3, 6 oder 12 Monate wählen."
        adr = ""
        if str(code or "").strip():
            adr, f = kurier_adr_pruefen(code)
            if not adr:
                return None, f
        wl = _warteliste()
        if len(wl) >= WARTELISTE_MAX:
            return None, "Die Warteliste ist voll (%d Einträge)." % WARTELISTE_MAX
        k = kunde_sauber(kunde)
        e = {"id": secrets.token_hex(4), "kunde": k, "tarif": m, "adr": adr, "zeit": jetzt_ms()}
        wl.append(e)
        _log("Geraet vorbereitet (Warteliste Nr. %d): %sTarif %d Monate%s" % (len(wl), (k + ", ") if k else "", m,
             ", nur OFFK3Y %s..." % adr[:8] if adr else ", jedes OFFK3Y"))
        _speichern(False)
        return dict(e), None

def vorbereitung_weg(eid=None):

    with _sperre:
        wl = _warteliste()
        if eid is None:
            n = len(wl)
            del wl[:]
            if n:
                _log("Warteliste geleert (%d Eintraege)" % n)
                _speichern(False)
            return True
        for i, e in enumerate(wl):
            if e.get("id") == str(eid):
                del wl[i]
                _log("Warteliste: Eintrag Nr. %d geloescht (%sTarif %d Monate)" % (i + 1, (e["kunde"] + ", ") if e.get("kunde") else "", e.get("tarif") or 0))
                _speichern(False)
                return True
        return False




NACHRICHT_TAGE = 7
NACHRICHT_MAX = 400


def _bestaetigte_adr(w, kk):

    kk = str(kk or "").lower()[:32]

    tr = [a for a in _ausweis_index(w).get(kk[:8], []) if a.startswith(kk)] if len(kk) >= 8 else []
    return tr[0] if len(tr) == 1 else ""


_aus_index = {"id": None, "n": -1, "idx": {}}


def _ausweis_index(w):

    aus = w.get("ausweise_k") or {}
    if _aus_index["id"] != id(aus) or _aus_index["n"] != len(aus):
        idx = {}
        for a in aus:
            if re.fullmatch(r"[0-9a-f]{32}", a):
                idx.setdefault(a[:8], []).append(a)
        _aus_index.update({"id": id(aus), "n": len(aus), "idx": idx})
    return _aus_index["idx"]


def _geraet_kurier_adr(w, g):
    adr = str(((g or {}).get("tb2") or {}).get("adr") or "")
    return adr if re.fullmatch(r"[0-9a-f]{32}", adr) and adr in (w.get("ausweise_k") or {}) else ""





def kurier_nachricht(kk, text):
    with _sperre:
        w = W()
        kk = str(kk or "").lower()
        text = " ".join(str(text or "").split())[:NACHRICHT_MAX]
        if len(kk) != 8 or any(c not in "0123456789abcdef" for c in kk):
            return None, "OFFK3Y-Nummer ungültig."
        if not text:
            return None, "Bitte einen Text eingeben."
        L = w.setdefault("nachrichten", [])
        nr = int(w.get("nachricht_nr") or 0) + 1
        w["nachricht_nr"] = nr
        e = {"id": nr, "art": 3, "ziel": kk, "gid": "", "text": text, "zeit": jetzt_ms(), "tag": heute()}
        L.append(e)
        w["nachrichten"] = [x for x in L if x["tag"] >= heute() - NACHRICHT_TAGE][-200:]
        _log("Nachricht Nr. %d an Kurier %s: %d Zeichen" % (nr, kk, len(text)))
        _speichern()
        return e, None


def kurier_sperren(kk, an):

    with _sperre:
        w = W()
        kk = str(kk or "").lower()
        if len(kk) != 8 or any(c not in "0123456789abcdef" for c in kk):
            return None, "OFFK3Y-Nummer ungültig."
        sp = w.setdefault("kurier_sperre", {})
        if an and kk in sp:
            return sp[kk], None
        if not an and kk not in sp:
            return None, "Dieses OFFK3Y ist nicht gesperrt."

        adr = _bestaetigte_adr(w, kk) or (sp.get(kk) or {}).get("ziel") or ""
        ziel = adr if len(adr) == 32 and adr.startswith(kk) else kk
        L = w.setdefault("nachrichten", [])
        nr = int(w.get("nachricht_nr") or 0) + 1
        w["nachricht_nr"] = nr
        L.append({"id": nr, "art": 4 if an else 5, "ziel": ziel, "gid": "", "text": "", "zeit": jetzt_ms(), "tag": heute()})
        w["nachrichten"] = [x for x in L if x["tag"] >= heute() - NACHRICHT_TAGE][-200:]
        if an:
            sp[kk] = {"seit": jetzt_ms(), "ziel": ziel}
        else:
            sp.pop(kk, None)
        _log("Kurier %s %s (ab dem naechsten Tagespaket)" % (kk, "GESPERRT" if an else "entsperrt"))
        _speichern()
        return sp.get(kk) or {}, None


def goldbrief_sperren(kb, an):

    with _sperre:
        w = W()
        kb = str(kb or "").lower()
        if not re.fullmatch(r"[0-9a-f]{16}", kb):
            return None, "Goldbrief-Nummer ungültig."
        sp = w.setdefault("goldbrief_sperre", {})

        if an == (kb in sp):
            return None, "Ist schon gesperrt." if an else "Ist nicht gesperrt."
        L = w.setdefault("nachrichten", [])
        nr = int(w.get("nachricht_nr") or 0) + 1
        w["nachricht_nr"] = nr
        L.append({"id": nr, "art": 8 if an else 9, "ziel": kb, "gid": "", "text": "", "zeit": jetzt_ms(), "tag": heute()})
        w["nachrichten"] = [x for x in L if x["tag"] >= heute() - NACHRICHT_TAGE][-200:]
        if an:
            sp[kb] = jetzt_ms()
        else:
            sp.pop(kb, None)
        _log("Goldbrief %s %s (ab dem naechsten Tagespaket)" % (kb[:4], "GESPERRT" if an else "freigegeben"))
        _speichern()
        return True, None


def goldbriefe_liste():

    w = W()
    akt, sp, am, nm = w.get("goldbrief_aktiv") or {}, w.get("goldbrief_sperre") or {}, w.get("anmeldungen") or {}, w.get("kurier_namen") or {}
    aus = []
    for x in reversed(w.get("goldbrief_buch") or []):
        kb = str(x.get("i") or "")
        e = {"i": kb, "t": x.get("t", "")}
        if kb in akt:
            kk = akt[kb]["kk"]
            e.update(aktiv=tag_datum(int(akt[kb]["tag"])).strftime("%d.%m.%Y"), kk=kk, name=nm.get(kk) or (am.get(kk) or {}).get("name") or "")
        elif kb in sp:
            e["gesperrt"] = True
        aus.append(e)
    return {"ok": bool(w.get("brief_d")), "anzahl": len(aus), "aktiv": sum(1 for e in aus if e.get("aktiv")), "gesperrt": sum(1 for e in aus if e.get("gesperrt")), "liste": aus}


def goldbriefe_bauen(n):

    w = W()
    ds = int(w["brief_d"], 16)
    aus = []
    for _ in range(n):
        kennung = secrets.token_bytes(8)
        d, pub = K.schluesselpaar()
        sig = K.ecdsa_signieren(ds, b"SB1" + kennung + pub)
        aus.append({"i": kennung.hex(), "p": K.b64u(pub), "qr": "QRSB1." + K.b64u(kennung + d.to_bytes(32, "big") + pub + sig)})
    heute_iso = datetime.date.today().isoformat()
    w.setdefault("goldbrief_buch", []).extend({"i": b["i"], "p": b["p"], "t": heute_iso} for b in aus)
    return aus


def goldbrief_zeigen():

    with _sperre:
        if not W().get("brief_d"):
            return {"ok": False, "fehler": "Brief-Siegel fehlt"}
        b = goldbriefe_bauen(1)[0]
        _log("Goldbrief %s am Bildschirm gezeigt" % b["i"][:4])
        _speichern(aenderung=False)
    return {"ok": True, "i": b["i"], "qr": b["qr"]}

def goldbriefe_pdf(anzahl):

    try:
        n = int(anzahl)
    except (TypeError, ValueError):
        return 400, {"ok": False, "fehler": "Anzahl fehlt"}
    if n < 1 or n > 100:
        return 400, {"ok": False, "fehler": "Anzahl 1 bis 100"}
    try:
        import goldbrief_werkstatt, reportlab, qrcode
    except Exception:
        return 200, {"ok": False, "fehler": "Drucken geht auf diesem Rechner noch nicht – bitte „Am Bildschirm zeigen“ nehmen."}
    with _sperre:
        if not W().get("brief_d"):
            return 200, {"ok": False, "fehler": "Brief-Siegel fehlt"}
        briefe = goldbriefe_bauen(n)
        _speichern(aenderung=False)
    return 200, goldbrief_werkstatt.pdf_bereitstellen(briefe)


def kurier_ueberall_loeschen(kk, name):

    with _sperre:
        w = W()
        kk = str(kk or "").lower()
        if len(kk) != 8 or any(c not in "0123456789abcdef" for c in kk):
            return None, "OFFK3Y-Nummer ungültig."
        if kk in (w.get("kurier_ueberall_weg") or {}):
            return None, "Dieses OFFK3Y ist schon überall gelöscht."
        am = (w.get("anmeldungen") or {}).get(kk) or {}
        soll = (w.get("kurier_namen") or {}).get(kk) or am.get("name") or ""
        ein = " ".join(str(name or "").split()).lower()
        if not ein or (ein != kk and ein != " ".join(soll.split()).lower()):
            return None, "Name stimmt nicht – bitte genau so eintippen, wie er hier heißt (oder die OFFK3Y-Nummer)."
        adr = _bestaetigte_adr(w, kk) or (w.get("kurier_sperre", {}).get(kk) or {}).get("ziel") or ""
        ziel = adr if len(adr) == 32 and adr.startswith(kk) else kk
        L = w.setdefault("nachrichten", [])
        nr = int(w.get("nachricht_nr") or 0) + 1
        w["nachricht_nr"] = nr
        L.append({"id": nr, "art": 7, "ziel": ziel, "gid": "", "text": "", "zeit": jetzt_ms(), "tag": heute()})
        w["nachrichten"] = [x for x in L if x["tag"] >= heute() - NACHRICHT_TAGE][-200:]
        w.setdefault("kurier_sperre", {}).setdefault(kk, {"seit": jetzt_ms(), "ziel": ziel})
        w.setdefault("kurier_ueberall_weg", {})[kk] = jetzt_ms()
        _log("Kurier %s UEBERALL GELOESCHT (ab dem naechsten Tagespaket)" % kk)
        _speichern()
        return True, None



ADMIN_CODEC_FEST = "BARkewCIcgoPurMTjUwZoFMZ0V2Uu-6Glu5hyL2W1HkaK9r4veeHZ2kEJaaoi92q2P2aLwJN-g-fmJHefrOCYU8"


ADMIN_CODEC_SIG_FEST = "BOuCJES0tSAXV1qUxjYG0NzDI3Dd0yCBA9Tz4PNTsc-DLCATLsrpH2qgYt2ycUC9GEwippcfB-JI9xG9-WCF194"




ADMIN_SPERRE_FRIST_MS = 3 * 86400000
ADMIN_SPERRE_VORLAUF_MS = 6 * 3600000


def _admin_sperre_befehl(ev):

    try:
        if len(ev) < 5:
            return None
        b, s = str(ev[3])[:1000], str(ev[4])[:120]
        if not K.ecdsa_pruefen(K.von_b64u(ADMIN_CODEC_SIG_FEST), ("OKSP1|" + b).encode(), K.von_b64u(s)):
            return None
        d = json.loads(b)
        ziel, bid, t = str(d.get("ziel") or "").lower(), str(d.get("id") or ""), int(d.get("t") or 0)
        alter = jetzt_ms() - t
        if not re.fullmatch(r"[0-9a-f]{8,64}", bid) or not (-ADMIN_SPERRE_VORLAUF_MS <= alter <= ADMIN_SPERRE_FRIST_MS):
            return None
        if ev[0] == "ksperre":
            if d.get("art") != "kurier" or not re.fullmatch(r"k:[0-9a-f]{32}", ziel):
                return None
        elif d.get("art") != "sperren" or not re.fullmatch(r"(k:[0-9a-f]{32}|n:[0-9a-f]{8,16})", ziel):
            return None
        return {"bid": bid, "ziel": ziel}
    except Exception:
        return None


def _admin_sperre_benutzt(w, bid):

    return any(str(x).split("|")[0] == bid for x in (w.get("admin_sperr_ids") or []))
def _admin_sperre_verbrauchen(w, bid):
    ids = w.setdefault("admin_sperr_ids", [])
    ids.append(bid)
    del ids[:-500]

def _admin_sperre_geraet(w, ziel):

    if not re.fullmatch(r"n:[0-9a-f]{8,16}", ziel):
        return None
    treffer = [gid for gid in w["geraete"] if gid.startswith(ziel[2:])]
    return treffer[0] if len(treffer) == 1 else None

def goldbrief_mac(wk_d, kb, pub65, adr):

    k = hashlib.sha256(b"SBA1 k" + K.ecdh(wk_d, pub65)).digest()
    return hmac.new(k, ("SBA1|" + kb + "|" + adr).encode(), hashlib.sha256).hexdigest()


def _goldbrief_schein(w, kb, nachweis):

    _, adr, mac = nachweis.split("-")
    x = next((b for b in (w.get("goldbrief_buch") or []) if str(b.get("i")) == kb), None)
    e = w["goldbrief_aktiv"][kb]
    if not x or kb in (w.get("goldbrief_sperre") or {}):
        _log("Goldbrief %s: kein Schein (%s)" % (kb[:4], "gesperrt" if x else "nicht im Buch"))
        return False
    try:
        gut = hmac.compare_digest(goldbrief_mac(int(w["wk_d"], 16), kb, K.von_b64u(x["p"]), adr), mac)
    except Exception:
        gut = False
    if not gut:
        _log("Goldbrief %s: Nachweis stimmt nicht - kein Schein" % kb[:4])
        return False
    if e.get("adr") and e["adr"] != adr:
        _log("Goldbrief %s: schon fuer OFFK3Y %s bestaetigt - kein zweiter Schein (%s)" % (kb[:4], e["adr"][:8], adr[:8]))
        return False
    if not e.get("adr"):
        e.update(kk=adr[:8], adr=adr, sig=K.b64u(K.ecdsa_signieren(int(w["ws_d"], 16), ("SBB2|%s|%s" % (kb, adr)).encode())))
        _log("Goldbrief %s: bestaetigt fuer OFFK3Y %s (Schein im naechsten Tagespaket)" % (kb[:4], adr[:8]))
    e["ok"] = False
    return True


def verloren_mac(wk_d, adr, pub_hex, gid, t):

    z = K.ecdh(wk_d, bytes.fromhex(pub_hex))
    k = hashlib.sha256(b"OKVL1 k" + z).digest()
    return hmac.new(k, ("OKVL1|" + adr + "|" + gid + "|" + str(int(t))).encode(), hashlib.sha256).hexdigest()[:32]


def _verloren_ok(w, ev, klar=None):

    try:
        if len(ev) < 4 or not ev[3]:
            return False
        gid = str(ev[1])
        g = w["geraete"].get(gid)
        if not g or not g.get("sig"):
            return False
        if klar is None:
            klar = K.problem_oeffnen(int(w["wk_d"], 16), K.von_b64u(str(ev[3])[:4000]))
        if not klar.startswith("VL1"):
            return False
        a = json.loads(klar[3:])
        tb = K.von_b64u(str(a.get("tb") or ""))
        if len(tb) != 161 or tb[:8].hex() != gid:
            return False
        adr, pub = tb[8:24].hex(), tb[32:97].hex()
        if str(a.get("a") or "") != adr or str(a.get("g") or "") != gid:
            return False
        if not K.bindung2_pruefen(K.von_b64u(g["sig"]), tb[:97], tb[97:]):
            return False
        t = int(a.get("t") or 0)

        if not (-ADMIN_SPERRE_VORLAUF_MS <= jetzt_ms() - t <= ADMIN_SPERRE_FRIST_MS):
            return False
        if not hmac.compare_digest(verloren_mac(int(w["wk_d"], 16), adr, pub, gid, t), str(a.get("m") or "")):
            return False
        kk = str((g.get("kurier_an") or {}).get("k") or "")
        if kk and kk != adr[:8]:
            return False
        ids = w.setdefault("verloren_ids", [])
        if (gid + "|" + str(t)) in ids:
            return False
        ids.append(gid + "|" + str(t)); del ids[:-300]


        znr = int.from_bytes(tb[24:32], "big")
        if znr > int((g.get("tb2") or {}).get("nr") or 0):
            g["tb2"] = {"adr": adr, "pub": pub, "nr": znr, "zeit": jetzt_ms()}
        return True
    except Exception:
        return False


def _bvp4(klar):
    d, eph = K.schluesselpaar()
    z = K.ecdh(d, K.von_b64u(ADMIN_CODEC_FEST))
    ke, km = hashlib.sha256(b"BVP4 k" + z).digest(), hashlib.sha256(b"BVP4 m" + z).digest()
    nonce, ct = secrets.token_bytes(16), bytearray()
    for i in range(0, len(klar), 32):
        blk = hmac.new(ke, b"BVP4 strom" + nonce + (i // 32).to_bytes(4, "big"), hashlib.sha256).digest()
        ct += bytes(a ^ b for a, b in zip(klar[i:i + 32], blk))
    roh = b"BVP4" + eph + nonce + bytes(ct)
    return roh + hmac.new(km, roh, hashlib.sha256).digest()[:16]

def _kurier_namen_fuer_codec(w):

    namen = {}
    am = w.get("anmeldungen") or {}
    for kk, v in (w.get("kuriere") or {}).items():
        n = (w.get("kurier_namen") or {}).get(kk) or v.get("name") or (am.get(kk) or {}).get("name") or ""
        if n:
            adr = _bestaetigte_adr(w, kk)
            namen[kk] = {"n": str(n)[:40], "a": adr if re.fullmatch(r"[0-9a-f]{32}", adr) and adr.startswith(kk) else ""}
    try:
        if not namen:
            return b""
        b = json.dumps({"t": jetzt_ms(), "k": namen}, ensure_ascii=False, separators=(",", ":"), sort_keys=True)
        s = K.ecdsa_signieren(int(w["ws_d"], 16), ("OKWN2|" + b).encode("utf-8"))
        return _bvp4(json.dumps({"b": b, "s": K.b64u(s)}, ensure_ascii=False).encode("utf-8"))
    except Exception as e:
        _log("Kurier-Namen fuer den Codec: %s" % e)
        return b""


def kurier_loeschen(kk):

    with _sperre:
        w = W()
        kk = str(kk or "").lower()
        if len(kk) != 8:
            return False
        (w.get("kuriere") or {}).pop(kk, None)
        (w.get("kurier_namen") or {}).pop(kk, None)
        (w.get("offline_kuriere") or {}).pop(kk, None)
        (w.get("anmeldungen") or {}).pop(kk, None)
        w.setdefault("kurier_weg", {})[kk] = heute()
        _log("Kurier %s aus der Liste genommen" % kk)
        _speichern(aenderung=False)
        return True

def nachricht_setzen(gid, ziel, text, kk=""):
    with _sperre:
        w = W()
        g = w["geraete"].get(str(gid))
        text = " ".join(str(text or "").split())[:NACHRICHT_MAX]
        if not g:
            return None, "Gerät nicht gefunden."
        if not text:
            return None, "Bitte einen Text eingeben."
        if ziel == "gemeldet":
            if not (g.get("falsch") or {}).get("adr"):
                return None, "Keine Meldung „falsches OFFK3Y“ bei diesem Gerät."
            art, z, wie = 1, g["falsch"]["adr"], "gemeldet"
        else:


            adr, wie = _geraet_kurier_adr(w, g), "gebunden"
            if kk:
                adr, wie = _bestaetigte_adr(w, kk), "gewaehlt"
                if not adr:
                    return None, "Dieses OFFK3Y hat keinen bestätigten Ausweis – an es kann nichts verschlüsselt werden."
            if not adr:
                return None, "Ohne bestätigten Kurier – nicht zustellbar. Bitte unten ein OFFK3Y mit bestätigtem Ausweis wählen."
            art, z = 1, adr
        L = w.setdefault("nachrichten", [])
        nr = int(w.get("nachricht_nr") or 0) + 1
        w["nachricht_nr"] = nr
        e = {"id": nr, "art": art, "ziel": z, "gid": str(gid), "text": text, "zeit": jetzt_ms(), "tag": heute(), "wie": wie}
        L.append(e)
        w["nachrichten"] = [x for x in L if x["tag"] >= heute() - NACHRICHT_TAGE][-200:]
        _log("Nachricht Nr. %d an %s %s (%s): %d Zeichen" % (nr, {"gemeldet": "gemeldeten Kurier", "gebunden": "gebundenen Kurier",
             "gewaehlt": "gewaehlten Kurier"}[wie], z[:8], str(gid)[:8], len(text)))
        _speichern()
        return e, None


def problem_antworten(pid, text, erledigt=False):

    with _sperre:
        w = W()
        p = next((x for x in w.get("probleme", []) if int(x["id"]) == int(pid)), None)
        if not p:
            return None, "Meldung nicht gefunden."
        if erledigt:
            p["erledigt"] = True
            if p.get("snr"):
                L = w.setdefault("nachrichten", [])
                nr = int(w.get("nachricht_nr") or 0) + 1
                w["nachricht_nr"] = nr
                L.append({"id": nr, "art": 6, "ziel": p["adr"], "gid": "", "text": str(int(p["snr"])), "zeit": jetzt_ms(), "tag": heute()})
                w["nachrichten"] = [x for x in L if x["tag"] >= heute() - NACHRICHT_TAGE][-200:]
                _log("Problem Nr. %d erledigt (geht mit dem naechsten Tagespaket an den Server)" % int(pid))
                _speichern()
            else:
                _speichern(False)
            return p, None
        text = " ".join(str(text or "").split())[:NACHRICHT_MAX]
        if not text:
            return None, "Bitte einen Text eingeben."
        L = w.setdefault("nachrichten", [])
        nr = int(w.get("nachricht_nr") or 0) + 1
        w["nachricht_nr"] = nr
        L.append({"id": nr, "art": 1, "ziel": p["adr"], "gid": "", "text": text, "zeit": jetzt_ms(), "tag": heute()})
        w["nachrichten"] = [x for x in L if x["tag"] >= heute() - NACHRICHT_TAGE][-200:]
        p.setdefault("antworten", []).append({"text": text, "zeit": jetzt_ms(), "nr": nr})
        _log("Antwort auf Problem Nr. %d (Nachricht Nr. %d)" % (int(pid), nr))
        _speichern()
        return p, None


def reservierung_setzen(gid, code):

    with _sperre:
        g = W()["geraete"].get(str(gid))
        if not g:
            return None, "Gerät nicht gefunden."
        adr = ""
        if str(code or "").strip():
            adr, f = kurier_adr_pruefen(code)
            if not adr:
                return None, f
            g["res"] = adr
        else:
            g.pop("res", None)
        g.pop("falsch", None)
        _log("Reservierung %s: %s" % (gid, "nur Kurier %s..." % adr[:8] if adr else "entfernt (jeder Kurier)"))
        _speichern()
        return adr, None


def geraet_zuruecknehmen(gid):

    with _sperre:
        w = W()
        g = w["geraete"].get(str(gid))
        if not g:
            return None, "Gerät nicht gefunden."
        L = w.setdefault("nachrichten", [])
        nr = int(w.get("nachricht_nr") or 0) + 1
        w["nachricht_nr"] = nr
        L.append({"id": nr, "art": 10, "ziel": str(gid), "gid": str(gid), "text": "", "zeit": jetzt_ms(), "tag": heute()})
        w["nachrichten"] = [x for x in L if x["tag"] >= heute() - NACHRICHT_TAGE][-200:]
        g.pop("res", None); g.pop("falsch", None)
        g["zurueck"] = jetzt_ms()
        _log("Geraet %s zurueckgenommen - Bindung wird mit dem naechsten Tagespaket still geloest" % str(gid)[:12])
        _speichern()
        return True, None


def sperren(gid, an):

    with _sperre:
        if gid in W()["geraete"]:
            vorher = bool(W()["geraete"][gid].get("gesperrt"))
            W()["geraete"][gid]["gesperrt"] = bool(an)
            W()["geraete"][gid].pop("verloren_v", None)
            if vorher and not an:
                W()["geraete"][gid]["entsperrt"] = jetzt_ms()
            _log("Werkstatt-Not-Aus: %s %s" % (gid, "GESPERRT" if an else "freigegeben"))
            if an and not vorher:
                _wechseln_ohne_sperre("Not-Aus: %s" % gid[:8])
            _speichern()
            return True
        return False


ALLE_BESTAETIGUNG = "LÖSCHEN"

def geraete_loeschen(gids=None, alle=False, bestaetigung=""):

    with _sperre:
        w = W()
        if alle:
            if str(bestaetigung).strip().upper() != ALLE_BESTAETIGUNG:
                return None
            gids = list(w["geraete"].keys())


            kw = w.setdefault("kurier_weg", {})
            for kk in list((w.get("kuriere") or {}).keys()) + list((w.get("anmeldungen") or {}).keys()):
                kw[kk] = heute()
            for f in ("kuriere", "kurier_namen", "offline_kuriere", "anmeldungen"):
                w[f] = {}
            _log("Alle Handys loeschen: OFFK3Y-Liste geleert")
        weg = 0
        korb = w.setdefault("papierkorb", [])
        for gid in gids or []:
            g = w["geraete"].pop(gid, None)
            if g is None:
                continue
            korb.append({"gid": gid, "geraet": g, "freigabe": w["freigaben"].pop(gid, None), "geloescht": jetzt_ms()})
            weg += 1
        del korb[:-100]
        if weg or alle:
            _log("%d Handy(s) GELOESCHT%s (im Papierkorb des Tresors)" % (weg, " – ALLE" if alle else ": " + ", ".join(g[:12] for g in gids or [])))
            _speichern()
        return weg


def tarif_setzen(gid, monate):
    with _sperre:
        g = W()["geraete"].get(gid)
        if not g or int(monate) not in LAUFZEIT_STUFEN:
            return None
        _lizenz_umstellen(g)
        d = int(monate) - int(g.get("tarif") or 0)
        g["tarif"] = int(monate)
        g["gekauft"] = max(0, int(g["gekauft"]) + d)
        g["bis"] = plus_monate(int(g["bis"]), d)
        _log("Tarif %s: %d Monate ab Aktivierung (gekauft gesamt %d, hoechstens bis %s)" % (gid, int(monate), g["gekauft"], tag_datum(g["bis"]).strftime("%d.%m.%Y")))
        _speichern()
        return g["bis"]


def laufzeit(gid, monate, verlaengern=True):

    with _sperre:
        g = W()["geraete"].get(gid)
        if not g or int(monate) not in LAUFZEIT_STUFEN:
            return None
        _lizenz_umstellen(g)
        g["gekauft"] = int(g["gekauft"]) + int(monate)
        g["bis"] = max(plus_monate(int(g["bis"]), int(monate)), plus_monate(heute(), AKTIVIERUNG_FRIST_MONATE + int(monate)))
        _log("Laufzeit %s: +%d Monate gekauft (gesamt %d, hoechstens bis %s)" % (gid, int(monate), g["gekauft"], tag_datum(g["bis"]).strftime("%d.%m.%Y")))
        _speichern()
        return g["bis"]

def frist_erneuern(gid):

    with _sperre:
        g = W()["geraete"].get(gid)
        if not g:
            return None
        _lizenz_umstellen(g)
        g["frist"] = plus_monate(heute(), AKTIVIERUNG_FRIST_MONATE)
        g["bis"] = max(int(g["bis"]), plus_monate(g["frist"], max(int(g.get("gekauft") or 0), LAUFZEIT_STANDARD_MONATE)))
        _log("Aktivierung %s wieder freigegeben: aktivierbar bis %s" % (gid, tag_datum(g["frist"]).strftime("%d.%m.%Y")))
        _speichern()
        return g["frist"]


def laufzeit_rest(gid, tage):

    with _sperre:
        g = W()["geraete"].get(gid)
        try:
            tage = int(tage)
        except (TypeError, ValueError):
            return None
        if not g or not -30 <= tage <= 800:
            return None
        _lizenz_umstellen(g)
        g["bis"] = heute() + tage
        g["onr"] = int(g.get("onr") or 0) + 1
        _log("Laufzeit %s von Hand gesetzt: noch %d Tage -> bis %s" % (gid, tage, tag_datum(g["bis"]).strftime("%d.%m.%Y")))
        _speichern()
        return g["bis"]


def _wechseln_ohne_sperre(grund):

    w = W()
    tag = heute()
    w["tage"][str(tag)] = K.b64u(secrets.token_bytes(32))


    for t in [t for t in w["tage"] if int(t) > tag]:
        del w["tage"][t]

    bis = max(int(w.get("vorrat_bis") or tag), int(w.get("vorrat_neu_bis") or 0))
    if bis > tag:
        w["vorrat_neu_bis"] = bis
        w.pop("vorrat_neu_gebaut", None)
    w["gestern_aus"] = tag
    w["wechsel"] = int(w.get("wechsel") or 0) + 1
    w["tw_tag"] = tag
    _log("TAGESSCHLUESSEL GEWECHSELT (%s) - alle bekommen einen neuen Tagescode" % grund)


def tagesschluessel_wechseln(grund):
    with _sperre:
        _wechseln_ohne_sperre(grund)
        _speichern()


def codes_erzeugen(monate, anzahl):

    with _sperre:
        if int(monate) not in LAUFZEIT_STUFEN:
            return None
        neu = []
        for _ in range(max(1, min(int(anzahl), CODES_MAX_AUF_EINMAL))):
            c = K.code_neu(int(monate))
            W()["codes"][K.code_hash(c).hex()] = {"code": c, "m": int(monate), "erzeugt": jetzt_ms(), "eingeloest": None}
            neu.append(c)
        _log("%d Aufladecodes fuer %d Monate erzeugt" % (len(neu), int(monate)))
        _speichern()
        return neu


def admin_code_neu():

    import secrets as _s
    with _sperre:
        z = "".join(_s.choice(K.CODE_ZEICHEN) for _ in range(20))
        code = "ADM-" + "-".join(z[i:i + 4] for i in range(0, 20, 4))
        W()["admin_hash"] = hashlib.sha256(b"BVA1" + K.code_normal(code).encode()).hexdigest()
        W()["admin_seit"] = jetzt_ms()
        W()["srv_admin"] = None
        _log("Neuer Admin-Code fuer den eigenen Kurier erzeugt (gilt ab dem naechsten Tagespaket)")
        _speichern()
        return code


def mehrere(gids, aktion, monate=0):
    ok = 0
    for gid in gids or []:
        gid = str(gid)
        if aktion == "laufzeit":
            r = laufzeit(gid, monate)
        elif aktion == "tarif":
            r = tarif_setzen(gid, monate)
        elif aktion == "frist":
            r = frist_erneuern(gid)
        else:
            r = None
        ok += r is not None
    return ok


RUECK_MAX = 4 * 1024 * 1024



def _steckbrief_voll(anm, adr):

    return (isinstance(anm, dict) and anm.get("adr") == adr and bool(str(anm.get("name") or "").strip())
            and len(str(anm.get("wort") or "").strip()) >= 3)

MASSE_MAX = {"aus": 500, "anm": 100, "bind": 2000, "aktiv": 1}
AUS_MAX = MASSE_MAX["aus"]
TB2_MAX = 200
RUECK_EV_MAX = 20000
AKTIV_MAX = 65535


def srv_fingerabdruck(srv_pub65):

    h = hashlib.sha256(bytes(srv_pub65)).hexdigest()[:16].upper()
    return " ".join(h[i:i + 4] for i in range(0, 16, 4))


def _rueck_srv_info(w):
    r = w.get("rueck") or {}
    try:
        if r.get("srv_pub") and r.get("srv_wechsel"):
            return {"ok": True, "fp": srv_fingerabdruck(K.von_b64u(r["srv_pub"])), "wechsel": srv_fingerabdruck(K.von_b64u(r["srv_wechsel"]))}
        if r.get("srv_pub"):
            return {"ok": True, "fp": srv_fingerabdruck(K.von_b64u(r["srv_pub"]))}
        if r.get("srv_vorschlag"):
            return {"ok": False, "fp": srv_fingerabdruck(K.von_b64u(r["srv_vorschlag"]))}
    except Exception:
        pass
    return None


def rueck_srv_bestaetigen(fp, ja):

    with _sperre:
        r = W()["rueck"]
        if r.get("srv_pub") and r.get("srv_wechsel"):

            v, alt = r["srv_wechsel"], r["srv_pub"]
            if not ja:
                r.pop("srv_wechsel", None)
                _log("Rueckfilm: Wechsel auf Server-Schluessel %s VERWORFEN - der bisherige %s bleibt" % (srv_fingerabdruck(K.von_b64u(v)), srv_fingerabdruck(K.von_b64u(alt))))
                _speichern(aenderung=False)
                return True
            if str(fp or "").upper() != srv_fingerabdruck(K.von_b64u(v)):
                return False
            r["srv_pub"] = v
            r.pop("srv_wechsel", None)


            r["ack"] = 0
            _log("Rueckfilm: Server-Schluessel von Kai GEWECHSELT: %s -> %s (Quittung auf 0)" % (srv_fingerabdruck(K.von_b64u(alt)), srv_fingerabdruck(K.von_b64u(v))))
            _speichern(aenderung=False)
            return True
        v = r.get("srv_vorschlag")
        if r.get("srv_pub") or not v:
            return False
        if not ja:
            r.pop("srv_vorschlag", None)
            _log("Rueckfilm: Server-Schluessel %s VERWORFEN" % srv_fingerabdruck(K.von_b64u(v)))
            _speichern(aenderung=False)
            return True
        if str(fp or "").upper() != srv_fingerabdruck(K.von_b64u(v)):
            return False
        r["srv_pub"] = v
        r.pop("srv_vorschlag", None)
        _log("Rueckfilm: Server-Schluessel von Kai bestaetigt (%s)" % srv_fingerabdruck(K.von_b64u(v)))
        _speichern(aenderung=False)
        return True

def _tb2_roh(gid, tb_b64):

    try:
        tb = K.von_b64u(str(tb_b64 or "")[:400])
    except Exception:
        return None
    return tb if len(tb) == 161 and tb[:8].hex() == str(gid) else None


def _rueck_vorbereiten(ev_roh, wk_d):

    gesehen, liste, weg = set(), [], {}
    if len(ev_roh) > RUECK_EV_MAX:
        weg["zuviel"] = len(ev_roh) - RUECK_EV_MAX
    for ev in ev_roh[:RUECK_EV_MAX]:
        try:
            if not isinstance(ev, list) or not ev or not isinstance(ev[0], str) or not _ev_sauber(ev):
                continue
            sch = json.dumps(ev, sort_keys=True, separators=(",", ":"))
        except Exception:
            continue
        if sch in gesehen:
            continue
        gesehen.add(sch)
        liste.append(ev)
    behalten = set()
    for art, n_max in MASSE_MAX.items():
        idx = [i for i, ev in enumerate(liste) if ev[0] == art]
        wahl = idx[-n_max:] if art in ("aktiv", "bind") else idx[:n_max]
        behalten |= set(wahl)
        if len(idx) > len(wahl) and art != "aktiv":
            weg[art] = len(idx) - len(wahl)

    tb2_neu = {}
    for i, ev in enumerate(liste):
        if ev[0] == "bind" and i in behalten and len(ev) > 4 and isinstance(ev[4], str) and ev[4]:
            tb = _tb2_roh(str(ev[1]), ev[4])
            if tb:
                znr = int.from_bytes(tb[24:32], "big")
                if str(ev[1]) not in tb2_neu or znr > tb2_neu[str(ev[1])][0]:
                    tb2_neu[str(ev[1])] = (znr, i, tb)
    with _sperre:
        gs = W()["geraete"]
        stand = {gid: (str((gs.get(gid) or {}).get("sig") or ""), int(((gs.get(gid) or {}).get("tb2") or {}).get("nr") or 0)) for gid in tb2_neu}
    tb2_ok, n_tb2 = {}, 0
    for gid, (znr, i, tb) in sorted(tb2_neu.items(), key=lambda x: x[1][1]):
        sig, alt_nr = stand.get(gid, ("", 0))
        if not sig or znr <= alt_nr:
            continue
        if n_tb2 >= TB2_MAX:
            weg["tb2"] = weg.get("tb2", 0) + 1
            continue
        n_tb2 += 1
        try:
            if K.bindung2_pruefen(K.von_b64u(sig), tb[:97], tb[97:]):
                tb2_ok[i] = {"adr": tb[8:24].hex(), "pub": tb[32:97].hex(), "nr": znr}
        except Exception:
            pass
    tg, ws_d = heute(), int(W()["ws_d"], 16)
    aus = []
    for i, ev in enumerate(liste):
        if ev[0] in MASSE_MAX and i not in behalten:
            continue
        vor = {}
        if i in tb2_ok:
            vor["tb2"] = tb2_ok[i]
        try:
            if ev[0] in ("problem", "nachtrag", "anm", "aus"):
                try:
                    vor["klar"] = K.problem_oeffnen(wk_d, K.von_b64u(str(ev[2])))
                except Exception as e:
                    vor["fehler"] = str(e)
            elif ev[0] == "verloren" and len(ev) > 3 and ev[3]:
                try:
                    vor["klar"] = K.problem_oeffnen(wk_d, K.von_b64u(str(ev[3])[:4000]))
                except Exception as e:
                    vor["fehler"] = str(e)
            elif ev[0] in ("csperre", "ksperre"):
                vor["bef"] = _admin_sperre_befehl(ev)
            elif ev[0] == "whs" and _wh_offen(W()):
                vor["wh"] = _wh_pruefen(str(ev[1]), K.von_b64u(str(ev[2])), K.von_b64u(W()["ws_pub"]))
            if ev[0] == "aus" and "klar" in vor and vor["klar"].startswith("AUS1"):
                a = json.loads(vor["klar"][4:])
                if isinstance(a, dict) and re.fullmatch(r"04[0-9a-f]{128}", str(a.get("p", ""))):
                    vor["mac_ok"] = hmac.compare_digest(kurier_ausweis_mac(wk_d, str(ev[1]), str(a["p"])), str(a.get("m", "")))
                    if vor["mac_ok"] and a.get("a") == str(ev[1]):
                        vor["tag"] = tg
                        vor["sig"] = K.b64u(K.ecdsa_signieren(ws_d, b"OKKA1" + bytes.fromhex(str(ev[1])) + bytes.fromhex(str(a["p"])) + tg.to_bytes(4, "big")))
        except Exception:
            pass
        aus.append((ev, vor))
    return aus, weg

SCHLEUSE = os.path.join(os.path.dirname(os.path.abspath(__file__)), "eingangsschleuse.py")
SCHLEUSE_ZEIT_S = 60

def _schleuse(gepackt):
    import subprocess
    import sys
    if not os.path.isfile(SCHLEUSE):
        raise ValueError("Eingangsschleuse fehlt (eingangsschleuse.py)")
    try:

        r = subprocess.run([sys.executable, "-B", "-I", "-S", SCHLEUSE], input=bytes(gepackt), capture_output=True, timeout=SCHLEUSE_ZEIT_S,
                           creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))
    except subprocess.TimeoutExpired:
        raise ValueError("Eingangsschleuse: Zeit abgelaufen")
    except OSError as e:
        raise ValueError("Eingangsschleuse startet nicht (%s)" % type(e).__name__)
    if r.returncode != 0 or not r.stdout or len(r.stdout) > 3 * RUECK_MAX:
        raise ValueError("Eingangsschleuse abgebrochen")
    erg = json.loads(r.stdout.decode("utf-8"))
    if not isinstance(erg, dict) or not erg.get("ok") or not isinstance(erg.get("ev"), list):
        raise ValueError("Eingangsschleuse: %s" % str((erg or {}).get("fehler") if isinstance(erg, dict) else "Antwort falsch")[:80])
    return erg


def rueck_annehmen(b64):

    import zlib as _z
    with _sperre:
        w = W()
        wk_d = int(w["wk_d"], 16)
        pin = w["rueck"].get("srv_pub")
        ack_vorher = int(w["rueck"].get("ack") or 0)
    try:
        roh = K.von_b64u(str(b64))
        if len(roh) > RUECK_MAX:
            raise ValueError("zu gross")
        nr, srv_pub, daten = K.rueck_oeffnen(wk_d, roh, None)
        if pin and srv_pub != K.von_b64u(pin):


            fp, fp_alt = srv_fingerabdruck(srv_pub), srv_fingerabdruck(K.von_b64u(pin))
            with _sperre:
                r = W()["rueck"]
                if r.get("srv_wechsel") != K.b64u(srv_pub):
                    r["srv_wechsel"] = K.b64u(srv_pub)
                    _log("Rueckfilm mit ANDEREM Server-Schluessel %s (bisher %s) - wartet auf Kais Wechsel-Bestaetigung" % (fp, fp_alt))
                    _speichern(aenderung=False)
            return {"ok": False, "srv_fp": fp, "srv_fp_alt": fp_alt, "fehler": "Rückfilm von einem ANDEREN Server-Schlüssel (" + fp +
                    ", bisher " + fp_alt + ") – nichts gelesen. Nur wenn du den Server neu aufgesetzt hast: auf der Startseite „Server-Schlüssel wechseln“."}
        if not pin:
            fp = srv_fingerabdruck(srv_pub)
            with _sperre:
                r = W()["rueck"]
                if r.get("srv_vorschlag") != K.b64u(srv_pub):
                    r["srv_vorschlag"] = K.b64u(srv_pub)
                    _log("Rueckfilm: unbekannter Server-Schluessel %s - wartet auf Kais Bestaetigung" % fp)
                    _speichern(aenderung=False)
            return {"ok": False, "srv_fp": fp, "fehler": "Server-Schlüssel noch nicht bestätigt – Fingerabdruck " + fp +
                    " mit dem Server vergleichen und auf der Startseite bestätigen. Danach den Rückfilm nochmal lesen."}


        inhalt = _schleuse(daten)
    except Exception as e:
        with _sperre:
            _log("Rueckfilm ABGELEHNT (%s)" % e)
        return {"ok": False, "fehler": str(e)}
    if nr <= ack_vorher:
        return {"ok": True, "neu": 0, "nr": nr, "schon": True}
    liste, weg_arten = _rueck_vorbereiten(inhalt.get("ev", []), wk_d)
    sw = inhalt.get("weg") or {}
    if int(sw.get("zuviel") or 0):
        weg_arten["zuviel"] = weg_arten.get("zuviel", 0) + int(sw["zuviel"])
    with _sperre:
        w = W()
        if nr <= int(w["rueck"].get("ack") or 0):
            return {"ok": True, "neu": 0, "nr": nr, "schon": True}

        if int(sw.get("fremd") or 0):
            w["rueck"]["fremd"] = {"nr": nr, "zeit": jetzt_ms(), "n": int(sw["fremd"]) + int((w["rueck"].get("fremd") or {}).get("n") or 0)}
            _log("Rueckfilm Nr. %d: Eingangsschleuse hat %d unbekannte/falsch gebaute Eintraege verworfen" % (nr, int(sw["fremd"])))

        if weg_arten:
            w["rueck"]["weg"] = {"nr": nr, "zeit": jetzt_ms(), "n": sum(weg_arten.values()), "arten": dict(weg_arten)}
            _log("Rueckfilm Nr. %d: %d Massen-Eintraege uebersprungen (%s) - kommen mit spaeteren Rueckfilmen wieder"
                 % (nr, sum(weg_arten.values()), ", ".join("%s %d" % x for x in sorted(weg_arten.items()))))
        else:
            w["rueck"].pop("weg", None)
        neu, wichtig, andere = 0, 0, 0
        sperr_film = 0
        gs = w["geraete"]
        kur_neu = None
        for ev, vor in liste:
            art = ev[0]
            if art not in ("paket", "klog"):
                andere += 1
            try:
                if art == "akt" and str(ev[1]) in gs:
                    gs[str(ev[1])]["aktiviert"] = int(ev[2])
                elif art == "ende" and str(ev[1]) in gs:
                    gs[str(ev[1])]["ende_server"] = int(ev[2])
                elif art == "code":


                    h, gid_c = str(ev[1]), str(ev[2])
                    c = w["codes"].get(h)
                    if c and not c.get("eingeloest") and gid_c in gs:
                        cv = w.setdefault("code_v", {})
                        if h not in cv:
                            cv[h] = {"gid": gid_c, "tag": max(0, min(int(ev[3]), heute())), "zeit": jetzt_ms()}
                            _log("Rueckfilm: Aufladecode (%d Mon.) fuer %s laut Server eingeloest -> Vorschlag" % (int(c["m"]), gid_c[:8]))
                        elif cv[h].get("gid") != gid_c:
                            cv[h]["abw"] = gid_c
                            _log("Rueckfilm: Aufladecode zweimal gemeldet (anderes Geraet %s) - nur Hinweis" % gid_c[:8])
                    neu += 1
                    continue

                elif art == "csperre":


                    bef = vor.get("bef")
                    if bef and _admin_sperre_benutzt(w, bef["bid"]):
                        _log("Rueckfilm: Admin-Sperrbefehl %s... schon ausgefuehrt - nicht noch einmal" % bef["bid"][:6])
                        neu += 1
                        continue
                    ziel_g = _admin_sperre_geraet(w, bef["ziel"]) if bef else None
                    if ziel_g:
                        _admin_sperre_verbrauchen(w, bef["bid"])
                    if ziel_g and sperr_film < 2:
                        sperr_film += 1
                        if not gs[ziel_g].get("gesperrt"):
                            gs[ziel_g]["gesperrt"] = True
                            gs[ziel_g].pop("verloren_v", None)
                            _wechseln_ohne_sperre("Admin-Sperre: %s" % ziel_g[:8])
                            _log("Rueckfilm: %s vom Admin-Codec gesperrt (Unterschrift + Ziel geprueft) -> Not-Aus in der Werkstatt" % ziel_g)
                            wichtig += 1
                        neu += 1
                        continue
                    gid_v = ziel_g or str(ev[1])
                    if gid_v in gs and not gs[gid_v].get("gesperrt"):
                        grund = "bremse" if ziel_g else ("ziel" if bef else "unterschrift")
                        gs[gid_v]["verloren_v"] = {"art": "csperre", "grund": grund, "zeit": jetzt_ms()}
                        _log("Rueckfilm: Sperre fuer %s nur als Vorschlag (%s)" % (gid_v[:8], {"bremse": "mehr als 2 Sperren in einem Film",
                             "ziel": "Ziel nur ueber Kurier-Zuordnung des Servers", "unterschrift": "ohne gueltige Admin-Codec-Unterschrift"}[grund]))
                    neu += 1
                    continue
                elif art == "ksperre":


                    bef = vor.get("bef")
                    if not bef or _admin_sperre_benutzt(w, bef["bid"]):
                        _log("Rueckfilm: Kurier-Sperre %s... %s - nicht uebernommen" % (str(ev[1])[:8], "schon ausgefuehrt" if bef else "ohne gueltige Admin-Codec-Unterschrift"))
                        neu += 1
                        continue
                    _admin_sperre_verbrauchen(w, bef["bid"])
                    adr_k = bef["ziel"][2:]
                    kk = adr_k[:8]
                    w.setdefault("kurier_sperre", {}).setdefault(kk, {"seit": jetzt_ms(), "ziel": adr_k})
                    _log("Rueckfilm: Kurier %s vom Admin-Codec gesperrt" % kk)
                    neu += 1
                    continue
                elif art == "verloren" and str(ev[1]) in gs and sperr_film < 2 and _verloren_ok(w, ev, vor.get("klar")):

                    sperr_film += 1
                    g_v = gs[str(ev[1])]
                    g_v.pop("verloren_v", None)
                    if not g_v.get("gesperrt"):
                        g_v["gesperrt"] = True
                        _wechseln_ohne_sperre("verloren (Nachweis des Kuriers): %s" % str(ev[1])[:8])
                        _log("Rueckfilm: %s verloren gemeldet, Nachweis des Kuriers gueltig -> Not-Aus" % str(ev[1])[:8])
                elif art == "verloren" and str(ev[1]) in gs:


                    if not gs[str(ev[1])].get("gesperrt"):
                        gs[str(ev[1])]["verloren_v"] = {"art": "verloren", "zeit": jetzt_ms()}
                        _log("Rueckfilm: %s laut Server als verloren gemeldet -> Vorschlag" % str(ev[1])[:8])
                    neu += 1
                    continue
                elif art == "falsch" and str(ev[1]) in gs:
                    nr_f = str(ev[3] or "")
                    if not re.fullmatch(r"[0-9 \-]{0,40}", nr_f):
                        nr_f = ""
                    gs[str(ev[1])]["falsch"] = {"adr": str(ev[2])[:64], "nr": nr_f, "tag": int(ev[4]), "zeit": jetzt_ms()}
                    _log("Rueckfilm: falscher Kurier fuer %s gemeldet (Nr. %s)" % (str(ev[1])[:8], str(ev[3] or "-")[:9]))
                elif art == "bind" and str(ev[1]) in gs:
                    v = ev[2]
                    kk = v if isinstance(v, str) and len(v) == 8 and all(c in "0123456789abcdef" for c in v) else ""
                    alt_k = (gs[str(ev[1])].get("kurier_an") or {}).get("k") or ""
                    if alt_k and alt_k != kk:
                        w.setdefault("offline_kuriere", {})[alt_k] = {"gid": str(ev[1]), "tag": int(ev[3])}
                    gs[str(ev[1])]["kurier_an"] = {"an": bool(kk) if isinstance(v, str) else bool(int(v)), "tag": int(ev[3]), "k": kk}
                    if kk:
                        w.setdefault("offline_kuriere", {})[kk] = {"gid": str(ev[1]), "tag": int(ev[3])}

                    t2 = vor.get("tb2")
                    if t2 and int(t2["nr"]) > int((gs[str(ev[1])].get("tb2") or {}).get("nr") or 0):
                        gs[str(ev[1])]["tb2"] = {"adr": t2["adr"], "pub": t2["pub"], "nr": int(t2["nr"]), "zeit": jetzt_ms()}
                    neu += 1
                    continue
                elif art == "kursnap":
                    kur_neu = {}
                    neu += 1
                    continue
                elif art == "kurseit":
                    kette, ks = str(ev[1]), w.setdefault("kurier_seit", {})
                    for i in range(0, len(kette) - 12, 13):
                        if kette[i + 8:i + 13].isdigit():
                            ks[kette[i:i + 8]] = int(kette[i + 8:i + 13])
                    continue
                elif art == "kurtag" and kur_neu is not None:
                    kette = str(ev[2])
                    for i in range(0, len(kette) - 7, 8):
                        kur_neu[kette[i:i + 8]] = int(ev[1])
                    continue
                elif art == "abg":
                    t_abg, kette = int(ev[1]), str(ev[2])
                    for i in range(0, len(kette) - 15, 16):
                        g = gs.get(kette[i:i + 16])
                        if g is not None and int(g.get("abgeholt") or 0) < t_abg:
                            g["abgeholt"] = t_abg
                    continue
                elif art == "notaus" and str(ev[1]) in gs:
                    gs[str(ev[1])]["notaus_server"] = {"st": int(ev[2]), "tag": int(ev[3])}
                    neu += 1
                    continue
                elif art == "problem":
                    text = vor["klar"][:2000] if "klar" in vor else "(nicht lesbar: %s)" % vor.get("fehler", "?")
                    pl = w.setdefault("probleme", [])

                    if any(x.get("adr") == str(ev[1]) and int(x.get("tag") or 0) == int(ev[3]) and x.get("text") == text for x in pl):
                        continue
                    pnr = int(w.get("problem_nr") or 0) + 1
                    w["problem_nr"] = pnr
                    pl.append({"id": pnr, "adr": str(ev[1]), "text": text, "tag": int(ev[3]), "zeit": jetzt_ms(), "antworten": [],
                               "snr": int(ev[4]) if len(ev) > 4 and isinstance(ev[4], int) else 0})
                    w["probleme"] = pl[-200:]
                    _log("Rueckfilm: Problem Nr. %d gemeldet (Kurier %s...)" % (pnr, str(ev[1])[:8]))
                    neu += 1
                    continue
                elif art == "nachtrag":
                    text = vor["klar"][:2000] if "klar" in vor else "(nicht lesbar: %s)" % vor.get("fehler", "?")
                    snr = int(ev[4]) if len(ev) > 4 and isinstance(ev[4], int) else 0
                    pl = w.setdefault("probleme", [])
                    p = next((x for x in reversed(pl) if x.get("adr") == str(ev[1]) and snr and int(x.get("snr") or 0) == snr), None) \
                        or next((x for x in reversed(pl) if x.get("adr") == str(ev[1])), None)
                    if p is None:
                        pnr = int(w.get("problem_nr") or 0) + 1
                        w["problem_nr"] = pnr
                        p = {"id": pnr, "adr": str(ev[1]), "text": "(Nachricht zu einem früheren Problem)", "tag": int(ev[3]), "zeit": jetzt_ms(), "antworten": [], "snr": snr}
                        pl.append(p)
                        w["probleme"] = pl[-200:]
                    if any(x.get("text") == text and int(x.get("tag") or 0) == int(ev[3]) for x in p.get("nachtraege", [])):
                        continue
                    p.setdefault("nachtraege", []).append({"text": text, "zeit": jetzt_ms(), "tag": int(ev[3])})
                    p["nachtraege"] = p["nachtraege"][-60:]
                    p["erledigt"] = False
                    _log("Rueckfilm: Nachricht zu Problem Nr. %d (Kurier %s...)" % (int(p["id"]), str(ev[1])[:8]))
                    neu += 1
                    continue
                elif art == "aktiv":
                    roh_a = ev[1] if len(ev) > 1 else ""
                    if isinstance(roh_a, str):
                        roh_a = [roh_a[i:i + 32] for i in range(0, len(roh_a), 32)]
                    if isinstance(roh_a, list):

                        al = sorted(set(str(x).lower() for x in roh_a if isinstance(x, str) and re.fullmatch(r"[0-9a-fA-F]{32}", x)))
                        w["aktiv_srv"] = {"zeit": jetzt_ms(), "adr": al[:AKTIV_MAX]}
                        if len(al) > AKTIV_MAX:
                            w["aktiv_srv"]["zuviel"] = len(al)
                            _log("Rueckfilm: Aktiv-Liste mit %d Adressen - nur %d passen (Neuanfang so nicht moeglich)" % (len(al), AKTIV_MAX))
                    neu += 1
                    continue
                elif art == "sb":
                    kb, kk = str(ev[1])[3:19], str(ev[2])[:8]
                    if re.fullmatch(r"[0-9a-f]{16}", kb) and re.fullmatch(r"[0-9a-f]{8}", kk):
                        ga, alt = w.setdefault("goldbrief_aktiv", {}), (w.get("goldbrief_aktiv") or {}).get(kb) or {}
                        if not alt.get("adr"):
                            ga[kb] = {"kk": kk, "tag": int(ev[3]) if len(ev) > 3 and isinstance(ev[3], int) else heute()}
                        if len(ev) > 4:
                            _goldbrief_schein(w, kb, str(ev[4]))
                        else:
                            _log("Rueckfilm: Goldbrief %s aktiviert von OFFK3Y %s" % (kb[:4], kk))
                        neu += 1
                    continue
                elif art == "sbok":
                    e = (w.get("goldbrief_aktiv") or {}).get(str(ev[1])[3:19])
                    if e and e.get("sig"):
                        e["ok"] = True
                        neu += 1
                    continue
                elif art == "anm":


                    try:
                        klar = vor.get("klar") or ""
                        a = json.loads(klar[4:]) if klar.startswith("ANM1") else None
                    except Exception:
                        a = None
                    if not isinstance(a, dict):
                        continue
                    t = lambda x, n: " ".join(str(x or "").split())[:n]
                    kk, adr = str(ev[1])[:8], str(ev[1])

                    if kk in (w.get("kurier_ueberall_weg") or {}):
                        _log("Rueckfilm: Anmeldung von ueberall geloeschtem OFFK3Y %s verworfen" % kk)
                        continue
                    am = w.setdefault("anmeldungen", {})
                    alt = am.get(kk) or {}

                    nr_neu, nr_erst = t(a.get("nr"), 30), anm_erste_nr(alt)
                    if alt and (alt.get("adr") not in (None, "", adr) or (nr_erst and nr_neu and nr20(nr_neu) != nr20(nr_erst))):
                        alt["abw"] = (list(alt.get("abw") or []) + [{"adr": adr, "nr": nr_neu, "name": t(a.get("n"), 48), "zeit": jetzt_ms()}])[-5:]
                        alt["abw_offen"] = True
                        _log("Rueckfilm: Anmeldung OFFK3Y %s mit ANDERER Sicherheitsnummer - die erste gilt weiter, bitte pruefen" % kk)
                        neu += 1
                        continue
                    neu_e = {"adr": adr, "name": t(a.get("n"), 48), "zeit": int(a.get("z") or 0) if isinstance(a.get("z"), int) else 0,
                             "handy": t(a.get("h"), 80), "nr": nr_erst or nr_neu, "ver": t(a.get("v"), 12), "sprache": t(a.get("sp"), 12),
                             "bild": t(a.get("bs"), 12), "app": bool(a.get("app")), "tag": int(ev[3]), "eingang": jetzt_ms(),
                             "erste": alt.get("erste") or jetzt_ms(), "namen": (alt.get("namen") or [])[-4:],
                             "nr_erst": nr_erst or nr_neu,
                             "nr_erst_zeit": (alt.get("nr_erst_zeit") or alt.get("erste") or jetzt_ms()) if nr_erst else (jetzt_ms() if nr_neu else 0),
                             "abw": alt.get("abw") or [], "abw_offen": bool(alt.get("abw_offen")),
                             "wort": t(a.get("sw"), 60) or alt.get("wort") or ""}
                    if alt.get("name") and alt.get("name") != neu_e["name"]:
                        neu_e["namen"] = (neu_e["namen"] + [alt["name"]])[-5:]
                    neu_e["offen"] = not (w.get("kurier_namen") or {}).get(kk)
                    am[kk] = neu_e
                    (w.get("kurier_weg") or {}).pop(kk, None)
                    w.setdefault("kuriere", {}).setdefault(kk, {"zuletzt": int(ev[3])})
                    _log("Rueckfilm: Anmeldung OFFK3Y %s (%s)" % (kk, neu_e["name"]))
                    wart = (w.get("aus_wartet") or {}).get(adr)
                    if wart and _steckbrief_voll(neu_e, adr) and not (w.get("ausweise_k") or {}).get(adr):
                        w["aus_wartet"].pop(adr, None)
                        sn, erst = K.sicherheitsnummer(adr, wart["pub"]), neu_e.get("nr_erst") or ""
                        if erst and nr20(erst) != sn:
                            w.setdefault("ausweis_pruefen", {})[adr] = {"pub": wart["pub"], "nr": sn, "name": neu_e["name"], "zeit": jetzt_ms(), "neu": False, "abw": True}
                            _log("Kurier-Ausweis %s...: Sicherheitsnummer weicht ab - Admin entscheidet" % adr[:8])
                        else:
                            kurier_ausweis_unterschreiben(w, adr, wart["pub"], "automatisch")
                            _log("Kurier-Ausweis %s... nach Steckbrief (Name + Sicherheitswort) unterschrieben" % adr[:8])
                            wichtig += 1
                    neu += 1
                    continue
                elif art == "nachr":
                    for x in w.get("nachrichten", []):
                        if int(x["id"]) == int(ev[1]) and str(ev[2]) in ("zugestellt", "kein_kurier", "gelesen"):
                            if x.get("status") != "gelesen":
                                x["status"] = str(ev[2])
                    neu += 1
                    continue
                elif art == "auftrag" and len(ev) >= 3:
                    if _auftrag_annehmen(str(ev[1]), str(ev[2])):
                        wichtig += 1
                    neu += 1
                    continue
                elif art == "srvadmin" and str(ev[1]) in gs:

                    w["srv_admin_v"] = {"gid": str(ev[1]), "tag": int(ev[2]), "zeit": jetzt_ms()}
                    neu += 1
                    continue
                elif art == "aus" and re.fullmatch(r"[0-9a-f]{32}", str(ev[1])):
                    try:
                        klar = vor.get("klar") or ""
                        a = json.loads(klar[4:]) if klar.startswith("AUS1") else None
                    except Exception:
                        a = None
                    adr = str(ev[1])
                    if isinstance(a, dict) and a.get("a") == adr and re.fullmatch(r"04[0-9a-f]{128}", str(a.get("p", ""))):
                        pub = str(a["p"])
                        mac_ok = bool(vor.get("mac_ok"))
                        alt = (w.get("ausweise_k") or {}).get(adr)
                        anm = (w.get("anmeldungen") or {}).get(adr[:8]) or {}
                        if not mac_ok:
                            _log("Kurier-Ausweis %s...: Nachweis falsch - verworfen" % adr[:8])
                        elif alt and alt.get("pub") == pub:
                            pass
                        elif alt:
                            w.setdefault("ausweis_pruefen", {})[adr] = {"pub": pub, "konflikt": True, "nr": K.sicherheitsnummer(adr, pub), "zeit": jetzt_ms()}
                            _log("Kurier-Ausweis %s...: KONFLIKT (anderer Schluessel) - Admin entscheidet" % adr[:8])
                        elif not _steckbrief_voll(anm, adr):


                            aw = w.setdefault("aus_wartet", {})
                            aw[adr] = {"pub": pub, "zeit": jetzt_ms()}
                            for alt_adr in sorted(aw, key=lambda x: aw[x].get("zeit", 0))[:-500]:
                                aw.pop(alt_adr, None)
                            _log("Kurier-Ausweis %s...: kein Steckbrief mit Name + Sicherheitswort - KEIN Ausweis (wartet)" % adr[:8])
                        else:


                            ap = w.setdefault("ausweis_pruefen", {})
                            sn, erst, vorschlag = K.sicherheitsnummer(adr, pub), anm_erste_nr(anm) if anm.get("adr") == adr else "", ap.get(adr)
                            abw = bool((erst and nr20(erst) != sn) or anm.get("abw") or (anm and anm.get("adr") not in (None, "", adr)))
                            if vorschlag and vorschlag.get("pub") != pub:
                                vorschlag["abw"] = True
                                vorschlag["zweit_nr"] = sn
                                _log("Kurier-Ausweis %s...: ZWEITER Schluessel gemeldet - der erste Vorschlag bleibt, Admin prueft" % adr[:8])
                            elif not abw and not (vorschlag and vorschlag.get("abw")):
                                if vor.get("sig") and int(vor.get("tag") or -1) == heute():
                                    w.setdefault("ausweise_k", {})[adr] = {"pub": pub, "tag": int(vor["tag"]), "sig": vor["sig"], "quelle": "automatisch", "zeit": jetzt_ms()}
                                    logbuch_eintragen(w, adr, pub, int(vor["tag"]))
                                    ap.pop(adr, None)
                                    _log("Kurier-Ausweis %s... automatisch unterschrieben" % adr[:8])
                                else:
                                    kurier_ausweis_unterschreiben(w, adr, pub, "automatisch")
                                wichtig += 1
                            elif vorschlag:
                                vorschlag["abw"] = bool(vorschlag.get("abw")) or abw
                            else:
                                ap[adr] = {"pub": pub, "nr": sn, "name": anm.get("name") or "", "zeit": jetzt_ms(), "neu": False, "abw": True}
                    neu += 1
                    continue
                elif art == "ausok" and re.fullmatch(r"[0-9a-f]{32}", str(ev[1])):
                    e = (w.get("ausweise_k") or {}).get(str(ev[1]))
                    if e:
                        e["ok"] = True
                    neu += 1
                    continue
                elif art == "gaus" and str(ev[1]) in gs:
                    gs[str(ev[1])]["ga_ok"] = True
                    neu += 1
                    continue
                elif art == "ksa" and len(ev) >= 5 and re.fullmatch(r"v[0-9]{6,18}", str(ev[1])) and re.fullmatch(r"[0-9a-f]{64}", str(ev[2])):
                    if _schon_unterschrieben(w, str(ev[2]), str(ev[1])):
                        _log("Rueckfilm: Kurier-Siegel %s ist schon unterschrieben - nicht nochmal gefragt" % str(ev[1]))
                        continue
                    w["ks_anfrage"] = {"v": str(ev[1]), "d": str(ev[2]), "n": int(ev[3]), "neu": re.sub(r"[^A-Za-z0-9_./;-]", "", str(ev[4]))[:500],
                                       "zeit": jetzt_ms()}
                    if len(ev) >= 6 and isinstance(ev[5], str) and len(ev[5]) <= KS_INHALT_MAX:
                        w["ks_anfrage"]["inhalt"] = ev[5]
                    _log("Rueckfilm: Bitte um Kurier-Siegel %s (%d Dateien)" % (str(ev[1]), int(ev[3])))
                    neu += 1
                    continue
                elif art == "asa" and len(ev) >= 3 and re.fullmatch(r"[A-Z0-9-]{2,16}", str(ev[1])) and re.fullmatch(r"[0-9a-f]{64}", str(ev[2])):


                    if _schon_unterschrieben(w, str(ev[2]), ("APP-" + str(ev[1]))[:20]):
                        _log("Rueckfilm: App-Unterschrift %s ist schon gesetzt - nicht nochmal gefragt" % str(ev[1]))
                        continue
                    w["as_anfrage"] = {"v": str(ev[1]), "d": str(ev[2]), "zeit": jetzt_ms()}
                    _log("Rueckfilm: Bitte um App-Unterschrift %s" % str(ev[1]))
                    neu += 1
                    continue
                elif art == "fahrt":
                    if isinstance(ev[2], dict) and fahrt_annehmen(w, int(ev[1]), ev[2]):
                        neu += 1
                    continue
                elif art == "klog":
                    _logbuch_quittung(w, int(ev[1]), int(ev[2]), int(ev[3]))
                    continue
                elif art in ("whs", "whl", "whc", "whok"):
                    if not _wh_offen(w):
                        continue
                    if art == "whs":
                        da = bool(vor.get("wh")) and _wh_uebernehmen(w, str(ev[1]), vor["wh"])
                    elif art == "whl":
                        da = _wh_laufzeit(w, str(ev[1]), *(int(x) for x in ev[2:6]))
                    elif art == "whc":
                        da = _wh_code(w, str(ev[1]), int(ev[2]))
                    else:
                        da = str(ev[1]) == w["wher"]["k"]
                        if da:
                            w["wher"].update(offen=False, fertig=jetzt_ms())
                            _log("Wiederherstellung fertig: Server hat alles seit der Kopie zurueckgeschickt")
                    neu += 1
                    wichtig += 1 if da else 0
                    continue
                elif art == "paket":
                    w["rueck"]["quittung"] = {"tag": int(ev[1]), "n": int(ev[2]), "zeit": jetzt_ms()}
                    if w.get("vorrat_neu_gebaut") is not None and int(ev[1]) > int(w["vorrat_neu_gebaut"]):
                        w.pop("vorrat_neu_bis", None)
                        w.pop("vorrat_neu_gebaut", None)


                    na = w.get("neuanfang")
                    if na and not na.get("quittiert") and int(ev[1]) > int(na.get("tag") or 0):
                        na["quittiert"] = jetzt_ms()
                        _log("NEU1: Server hat ein Paket nach dem Neuanfang quittiert (Tag %d) - NEU1 reist ab jetzt nicht mehr mit" % int(ev[1]))
                    neu += 1
                    continue
                else:
                    continue
                neu += 1
                wichtig += 1
            except Exception:
                continue
        w["rueck"]["ack"] = nr
        w["rueck"]["zuletzt"] = jetzt_ms()
        if kur_neu is not None:
            w.setdefault("kurier_namen", {})
            for kk, v in (w.get("kuriere") or {}).items():
                if v.get("name"):
                    w["kurier_namen"].setdefault(kk, v["name"])
            weg = w.get("kurier_weg") or {}
            w["kuriere"] = {kk: {"zuletzt": tg} for kk, tg in kur_neu.items() if tg > int(weg.get(kk, -1))}
        _log("Rueckfilm Nr. %d eingelesen: %d Eintraege" % (nr, neu))
        _speichern(aenderung=wichtig > 0)
        return {"ok": True, "neu": neu, "nr": nr, "andere": andere}


def freigeben(gid):

    with _sperre:
        if gid not in W()["geraete"]:
            return False
        W()["freigaben"][gid] = jetzt_ms()
        if W()["geraete"][gid].get("gesperrt"):


            W()["geraete"][gid]["gesperrt"] = False
            _log("Freigabe hebt auch den Werkstatt-Not-Aus fuer %s auf" % gid)
        _log("Freigabe fuer %s - steht ab dem naechsten Tagespaket drin; das Handy muss sich neu mit einem Kurier verbinden" % gid)
        _speichern()
        return True


AUFTRAG_ARTEN = {"sperren": "Gerät sperren", "freigeben": "Gerät entsperren (Freigabe)", "laufzeit": "Laufzeit verlängern",
                 "frist": "Aktivierung wieder freigeben", "codes": "Aufladecodes erzeugen", "anmeldung": "Neue Geräte zulassen (30 Min.)"}
AUFTRAG_MIT_GERAET = ("sperren", "freigeben", "laufzeit", "frist")
AUFTRAG_NUR_TIPP = ("freigeben",)
AUFTRAG_GUELTIG_TAGE = 7
AUFTRAG_STAND_TAGE = 30
OKA_ZEIT_MS = 30 * 60000
EINRICHTEN_MS = 30 * 60000

ST_AUS, ST_AB, ST_UNG, ST_WARTET, ST_ALT, ST_LAEUFT = 1, 2, 3, 4, 5, 6


def online_einrichten(code):

    t = str(code or "").strip()
    with _sperre:
        w = W()
        o = w.setdefault("online", {"nr": 0})
        neu = o.get("neu") if int((o.get("neu") or {}).get("zeit") or 0) > jetzt_ms() - EINRICHTEN_MS else {}
        try:
            if t.startswith("OKAD1."):
                sig, dh, adr = K.okad_lesen(t)
                neu.update({"sig": K.b64u(sig), "dh": K.b64u(dh), "adr": adr})
            elif t.startswith("OKAE1."):
                neu["auth"] = K.b64u(K.okae_lesen(t))
            else:
                return None, "Das ist kein Einrichtungs-Code (OKAD1 vom Admin-OFFK3Y oder OKAE1 vom OFFK3Y-Schlüssel)."
        except ValueError as e:
            return None, str(e)
        neu["zeit"] = jetzt_ms()
        if not (neu.get("sig") and neu.get("auth")):
            o["neu"] = neu
            _log("Online-Werkstatt einrichten: %s gelesen, es fehlt noch %s" % ("Admin-OFFK3Y" if neu.get("sig") else "OFFK3Y-Schlüssel",
                 "der OFFK3Y-Schlüssel (OKAE1)" if neu.get("sig") else "der Admin-OFFK3Y (OKAD1)"))
            _speichern(False)
            return ("auth" if neu.get("sig") else "admin"), None

        neu["bereit"] = True
        o["neu"] = neu
        _log("Online-Werkstatt einrichten: beide Codes gelesen - wartet auf Kais Bestaetigung der Admin-Nummer %s" % neu["adr"][:8])
        _speichern(False)
        return "bestaetigen", None

def online_bestaetigen(ja, admin_k=""):

    with _sperre:
        w = W()
        o = w.setdefault("online", {"nr": 0})
        neu = o.get("neu") if int((o.get("neu") or {}).get("zeit") or 0) > jetzt_ms() - EINRICHTEN_MS else None
        if not neu or not neu.get("bereit") or not (neu.get("sig") and neu.get("auth")):
            return None, "Nichts zu bestätigen – bitte beide Codes neu einlesen."
        if not ja:
            o.pop("neu", None)
            _log("Online-Werkstatt einrichten VERWORFEN (Admin-Nummer %s nicht bestaetigt)" % neu.get("adr", "")[:8])
            _speichern(False)
            return "verworfen", None
        if str(admin_k or "").lower().replace(" ", "") != neu["adr"][:8]:
            return None, "Die Nummer hat sich geändert – bitte beide Codes neu einlesen."
        o.pop("neu", None)
        o.update({"nr": int(o.get("nr") or 0) + 1, "sig": neu["sig"], "dh": neu["dh"], "adr": neu["adr"], "auth": neu["auth"],
                  "seit": jetzt_ms(), "auth_n": 0})
        _alte_auftraege_zu(w, "Zugang neu eingerichtet")
        _log("ONLINE-WERKSTATT eingerichtet (Zugang Nr. %d, Admin-OFFK3Y %s..., Schlüssel %s) - gilt ab dem nächsten Tagespaket"
             % (o["nr"], neu["adr"][:8], _auth_kennung(neu["auth"])))
        _speichern()
        return "fertig", None
def online_widerrufen():

    with _sperre:
        w = W()
        o = w.setdefault("online", {"nr": 0})
        for k in ("sig", "dh", "adr", "auth", "seit", "auth_n", "neu"):
            o.pop(k, None)
        o["nr"] = int(o.get("nr") or 0) + 1
        _alte_auftraege_zu(w, "Zugang widerrufen")
        _log("ONLINE-WERKSTATT WIDERRUFEN (Zugang Nr. %d) - ab dem nächsten Tagespaket auch beim Server" % o["nr"])
        _speichern()


def _alte_auftraege_zu(w, grund):
    for x in w.get("auftraege", []):
        if x.get("status") == ST_WARTET:
            x.update({"status": ST_AB, "grund": grund, "aus": jetzt_ms()})


def _auth_kennung(auth_b64):
    try:
        return hashlib.sha256(K.von_b64u(auth_b64)).hexdigest()[:8]
    except Exception:
        return "?"


def _auftraege_altern(w):
    grenze = jetzt_ms() - AUFTRAG_GUELTIG_TAGE * TAG_MS
    for x in w.get("auftraege", []):
        if x.get("status") == ST_WARTET and int(x.get("ein") or 0) < grenze:
            x.update({"status": ST_ALT, "grund": "nicht innerhalb von %d Tagen bestätigt" % AUFTRAG_GUELTIG_TAGE, "aus": jetzt_ms()})


def _zugang_block(w, ws_d):
    o = w.get("online") or {}
    if o.get("sig") and o.get("auth"):
        return K.zugang_bauen(ws_d, int(o.get("nr") or 0), K.von_b64u(o["sig"]), K.von_b64u(o["dh"]), bytes.fromhex(o["adr"]), K.von_b64u(o["auth"]))
    return K.zugang_bauen(ws_d, int(o.get("nr") or 0))

def _auftrag_annehmen(s, sig_b64):

    w = W()
    o = w.get("online") or {}
    L = w.setdefault("auftraege", [])
    try:
        d = json.loads(s) if len(s) <= 1000 else None
    except ValueError:
        d = None
    if not isinstance(d, dict) or not re.fullmatch(r"[0-9a-f]{16}", str(d.get("id", ""))):
        _log("Rückfilm: Auftrag nicht lesbar - verworfen")
        return False
    aid = str(d["id"])
    if any(x.get("id") == aid for x in L):
        return False
    art, gid = str(d.get("art", ""))[:20], str(d.get("gid") or "")[:16].lower()
    try:
        m, n, t = int(d.get("m") or 0), int(d.get("n") or 0), int(d.get("t") or 0)
    except (TypeError, ValueError):
        m, n, t = 0, 0, 0
    e = {"id": aid, "art": art, "gid": gid, "m": m, "n": n, "t": t, "ein": jetzt_ms(), "status": ST_WARTET, "grund": "",
         "zugang": int(o.get("nr") or 0)}
    grund = ""
    if not o.get("sig"):
        grund = "Kein Online-Zugang eingerichtet"
    elif not K.admin_pruefen(K.von_b64u(o["sig"]), "OKAB1", s, sig_b64):
        grund = "Unterschrift des Admin-OFFK3Y stimmt nicht"
    elif t < int(o.get("seit") or 0) - EINRICHTEN_MS:
        grund = "Auftrag ist älter als der Zugang"
    elif art != "sperren":
        grund = "Online nur noch Sperren – Öffnendes nur in der Offline-Werkstatt"
    elif art not in AUFTRAG_ARTEN:
        grund = "Unbekannter Auftrag"
    elif art in AUFTRAG_MIT_GERAET and gid not in w["geraete"]:
        grund = "Gerät %s… ist hier nicht bekannt" % gid[:8]
    elif art == "laufzeit" and m not in LAUFZEIT_STUFEN or art == "codes" and (m not in LAUFZEIT_STUFEN or not 1 <= n <= CODES_MAX_AUF_EINMAL):
        grund = "Angaben im Auftrag unsinnig"
    else:
        try:
            zaehler, zeit = K.oka_lesen(d.get("oka"), K.von_b64u(o["auth"]))
        except ValueError as x:
            grund = str(x)
        else:
            if zaehler <= int(o.get("auth_n") or 0):
                grund = "Code des OFFK3Y-Schlüssels war schon benutzt"
            elif abs(zeit - t) > OKA_ZEIT_MS:
                grund = "Code des OFFK3Y-Schlüssels passt zeitlich nicht zum Auftrag"
            else:
                o["auth_n"] = zaehler
    if grund:
        e.update({"status": ST_UNG, "grund": grund, "aus": jetzt_ms()})
        _log("Rückfilm: Auftrag %s (%s) ABGELEHNT - %s" % (aid[:6], AUFTRAG_ARTEN.get(art, art), grund))
    gesperrt = False
    if not grund and art == "sperren":
        g = w["geraete"][gid]
        if not g.get("gesperrt"):
            g["gesperrt"] = True
            _wechseln_ohne_sperre("vom Admin-OFFK3Y gesperrt: %s" % gid[:8])
            gesperrt = True
        e.update({"status": ST_AUS, "grund": "sofort (sichere Richtung)", "aus": jetzt_ms()})
        _log("Rückfilm: Gerät %s vom Admin-OFFK3Y GESPERRT (Not-Aus)" % gid[:8])
    elif not grund and art in AUFTRAG_NUR_TIPP:
        _log("Rückfilm: Auftrag vom Admin-OFFK3Y wartet auf Bestätigung: %s %s" % (AUFTRAG_ARTEN[art], gid[:8]))
    elif not grund:
        e["auto"] = True
    L.append(e)
    w["auftraege"] = L[-300:]
    return gesperrt


def online_auto():

    with _sperre:
        ids = [x["id"] for x in W().get("auftraege", []) if x.get("status") == ST_WARTET and x.get("art") not in AUFTRAG_NUR_TIPP]
    for aid in ids:
        online_ausfuehren(aid, True, auto=True)
    return len(ids)


def online_ausfuehren(aid, ja, auto=False):

    with _sperre:
        w = W()
        e = next((x for x in w.get("auftraege", []) if x.get("id") == aid), None)
        if not e or e.get("status") != ST_WARTET:
            return None, "Dieser Auftrag ist nicht mehr offen."
        if auto and e.get("art") in AUFTRAG_NUR_TIPP:
            return None, "Entsperren nur per Tipp."
        if int(e.get("zugang") or -1) != int((w.get("online") or {}).get("nr") or 0) or not (w.get("online") or {}).get("sig"):
            e.update({"status": ST_AB, "grund": "Zugang inzwischen geändert", "aus": jetzt_ms()})
            _speichern()
            return None, "Der Online-Zugang wurde inzwischen geändert – Auftrag verworfen."
        if not ja:
            e.update({"status": ST_AB, "grund": "in der Werkstatt abgelehnt", "aus": jetzt_ms()})
            _log("Auftrag %s abgelehnt (%s %s)" % (aid[:6], AUFTRAG_ARTEN.get(e["art"]), e["gid"][:8]))
            _speichern()
            return e, None
        e["status"] = ST_LAEUFT
        art, gid, m, n = e["art"], e["gid"], int(e.get("m") or 0), int(e.get("n") or 0)

    erg = None
    if art == "freigeben":
        erg = freigeben(gid) or None
    elif art == "laufzeit":
        erg = laufzeit(gid, m)
    elif art == "frist":
        erg = frist_erneuern(gid)
    elif art == "codes":
        erg = codes_erzeugen(m, n)

    with _sperre:
        if erg is None:
            e.update({"status": ST_UNG, "grund": "Ausführen ging nicht", "aus": jetzt_ms()})
        else:
            e.update({"status": ST_AUS, "grund": "automatisch nach Prüfung" if auto else "in der Werkstatt bestätigt", "aus": jetzt_ms()})
        _log("Auftrag vom Admin-OFFK3Y %s: %s %s" % ("AUSGEFÜHRT" if erg is not None else "ging nicht", AUFTRAG_ARTEN.get(art), gid[:8]))
        _speichern()
        return e, None


def _online_info(w):
    o = w.get("online") or {}
    neu = o.get("neu") if int((o.get("neu") or {}).get("zeit") or 0) > jetzt_ms() - EINRICHTEN_MS else None
    gs = w["geraete"]
    return {"eingerichtet": bool(o.get("sig") and o.get("auth")), "nr": int(o.get("nr") or 0), "seit": o.get("seit"),
            "admin_k": (o.get("adr") or "")[:8], "schluessel": _auth_kennung(o["auth"]) if o.get("auth") else "",
            "schwebend": ({"admin": bool(neu.get("sig")), "schluessel": bool(neu.get("auth")),

                           "bereit": bool(neu.get("bereit")), "admin_k": (neu.get("adr") or "")[:8] if neu.get("bereit") else "",
                           "schluessel_k": _auth_kennung(neu["auth"]) if neu.get("bereit") and neu.get("auth") else ""} if neu else None),
            "arten": AUFTRAG_ARTEN,
            "auftraege": [dict(x, name=(gs.get(x.get("gid")) or {}).get("kunde") or (gs.get(x.get("gid")) or {}).get("name") or "")
                          for x in w.get("auftraege", [])][-40:]}







def _tagesschluessel(tag):

    s = str(tag)
    tage = W()["tage"]
    if s not in tage:
        tage[s] = K.b64u(secrets.token_bytes(32))
        for alt in [t for t in tage if int(t) < heute() - 2]:
            del tage[alt]
    return K.von_b64u(tage[s])



VORRAT_MAX_TAGE = 365
VORRAT_MAX_BYTES = 6 * 1024 * 1024


def vorrat_tage_wirksam(w=None):
    w = w or W()
    n_g = sum(1 for g in w["geraete"].values() if not g.get("gesperrt"))
    soll = max(1, min(VORRAT_MAX_TAGE, int(w.get("vorrat_tage") or 1)))
    return max(1, min(soll, VORRAT_MAX_BYTES // (88 * max(1, n_g) + 260)))


def vorrat_setzen(tage):
    with _sperre:
        try:
            t = int(tage)
        except (TypeError, ValueError):
            return None
        if not 1 <= t <= VORRAT_MAX_TAGE:
            return None
        W()["vorrat_tage"] = t
        _log("Vorrat: %d %s" % (t, "Tag (wie gross - jeden Tag ein Paket)" if t == 1 else "Tage im Voraus"))
        _speichern()
        return t


def _qw(g):
    return K.von_b64u(g["qw"]) if g.get("qw_ok") and g.get("qw") else None

def paket_erzeugen():

    with _sperre:
        w = W()
        _quanten_abschluss(w)
        tag = heute()
        if not w.get("tw_erst"):
            w["tw_erst"], w["tw_tag"] = tag, tag
        t_heute = _tagesschluessel(tag)
        t_gestern = K.von_b64u(w["tage"][str(tag - 1)]) if str(tag - 1) in w["tage"] and w.get("gestern_aus") != tag else None
        wk_d, ws_d = int(w["wk_d"], 16), int(w["ws_d"], 16)
        umschlaege, register, lizenzen, abgelaufen = [], [], [], 0
        for gid_hex, g in w["geraete"].items():
            if g.get("gesperrt"):
                continue
            _lizenz_umstellen(g)
            gid = bytes.fromhex(gid_hex)
            lizenzen.append((gid, int(g["gekauft"]), int(g["frist"]), int(g["bis"]), int(g.get("onr") or 0)))
            if int(g["bis"]) < tag:
                abgelaufen += 1
            umschlaege.append(K.umschlag_bauen(wk_d, K.von_b64u(g["enc"]), gid, tag, t_heute, t_gestern, _qw(g)))
            if g["reg_tag"] >= tag - REG_TAGE:
                register.append((gid, K.von_b64u(g["sig"])))
        grenze = jetzt_ms() - REG_TAGE * TAG_MS
        for gid_hex in [g for g, z in w["freigaben"].items() if z < grenze]:
            del w["freigaben"][gid_hex]
        freigaben = [(bytes.fromhex(g), z) for g, z in w["freigaben"].items()]
        codes = [(bytes.fromhex(h), int(c["m"])) for h, c in w["codes"].items() if not c.get("eingeloest")]
        extras = {"admin": bytes.fromhex(w["admin_hash"]) if w.get("admin_hash") else None, "wk_pub": K.von_b64u(w["wk_pub"]),
                  "rueck_ack": int(w["rueck"].get("ack") or 0)}
        sperrliste = [bytes.fromhex(g) for g, x in w["geraete"].items() if x.get("gesperrt")]
        reserviert = [(bytes.fromhex(g), K.reservierung_bytes(x["res"])) for g, x in w["geraete"].items() if x.get("res")]
        nachrichten = [(x["art"], bytes.fromhex(x["ziel"]), x["id"], x["text"]) for x in w.get("nachrichten", [])
                       if x["tag"] >= tag - NACHRICHT_TAGE and x["art"] not in (1, 2, 3)]
        _auftraege_altern(w)
        zugang, au_stand = _zugang_block(w, ws_d), [(bytes.fromhex(x["id"]), int(x["status"])) for x in w.get("auftraege", [])
                                                     if int(x.get("ein") or 0) > jetzt_ms() - AUFTRAG_STAND_TAGE * TAG_MS]
        ku_liste = [bytes.fromhex(kk) for kk in (w.get("kuriere") or {}) if len(kk) == 8 and all(c in "0123456789abcdef" for c in kk)]


        w["aenderung"] = int(w.get("aenderung") or 0) + 1
        bloecke = _paket_bloecke(w, ws_d, tag) + [(b"AEND", int(w["aenderung"]).to_bytes(8, "big"))]
        bloecke += _neuanfang_bloecke(w, tag)
        roh = K.paket_bauen(ws_d, tag, umschlaege, register, freigaben, lizenzen=lizenzen, codes=codes, extras=extras, sperren=sperrliste,
                            reserviert=reserviert, nachrichten=nachrichten, zugang=zugang, auftraege=au_stand,
                            kuriere=ku_liste, kurier_namen=_kurier_namen_fuer_codec(w),
                            bloecke=bloecke)
        tage_v = vorrat_tage_wirksam(w)
        neu_bis = int(w.get("vorrat_neu_bis") or 0)
        if neu_bis and neu_bis < tag:
            w.pop("vorrat_neu_bis", None)
            w.pop("vorrat_neu_gebaut", None)
        elif neu_bis >= tag + tage_v:
            n_g = sum(1 for g in w["geraete"].values() if not g.get("gesperrt"))
            grenze = max(1, min(VORRAT_MAX_TAGE, VORRAT_MAX_BYTES // (88 * max(1, n_g) + 260)))
            tage_v = min(neu_bis - tag + 1, grenze)
            if tage_v < neu_bis - tag + 1:
                _log("ACHTUNG: alter Vorrat reicht bis %s, das neue Paket nur bis %s - Server muss den Rest verwerfen"
                     % (tag_datum(neu_bis).strftime("%d.%m.%Y"), tag_datum(tag + tage_v - 1).strftime("%d.%m.%Y")))
            w["vorrat_neu_gebaut"] = tag
        if tage_v > 1:
            teile = [roh]
            for t in range(tag + 1, tag + tage_v):
                t_h, t_g = _tagesschluessel(t), _tagesschluessel(t - 1)
                us = [K.umschlag_bauen(wk_d, K.von_b64u(g["enc"]), bytes.fromhex(gh), t, t_h, t_g, _qw(g))
                      for gh, g in w["geraete"].items() if not g.get("gesperrt")]
                teile.append(K.paket_bauen(ws_d, t, us, [], [], lizenzen=[], codes=[], extras={}, sperren=[]))
            roh = b"TDV1" + len(teile).to_bytes(4, "big") + b"".join(len(x).to_bytes(4, "big") + x for x in teile)
            w["vorrat_bis"] = tag + tage_v - 1
        else:
            w["vorrat_bis"] = tag
        _log("Tagespaket erzeugt: Tag %d, %d Umschlaege, %d Register, %d Freigaben, %d ueber der Obergrenze, %.1f KB"
             % (tag, len(umschlaege), len(register), len(freigaben), abgelaufen, len(roh) / 1024))
        w["paket_aenderung"] = int(w.get("aenderung") or 0)
        _speichern(False)
        return tag, roh, len(umschlaege)



def zuruecksetzen():
    with _sperre:
        if not TEST:
            return False
        w = W()
        w["geraete"], w["tage"], w["freigaben"], w["ereignisse"] = {}, {}, {}, []
        w["codes"], w["rueck"] = {}, {}
        w.pop("admin_hash", None)
        w.pop("vorbereitung", None)
        w.pop("warteliste", None)
        _log("ZURUECKGESETZT (Test): Geraete, Tagesschluessel, Freigaben geleert - Werkstatt-Schluessel bleiben")
        _speichern()
        return True


def testgeraete_dazu(n):
    with _sperre:
        if not TEST:
            return None
        n = max(1, min(int(n), TEST_HANDYS_MAX))
        vorhanden = sum(1 for g in W()["geraete"].values() if g["name"].startswith("Test-Handy"))
        for i in range(n):
            _, enc = K.schluesselpaar()
            _, sig = K.schluesselpaar()
            gid = K.gid_von(enc, sig).hex()
            W()["geraete"][gid] = {"enc": K.b64u(enc), "sig": K.b64u(sig), "name": "Test-Handy %04d" % (vorhanden + i + 1),
                                   "reg": jetzt_ms(), "reg_tag": heute(), "gesperrt": False, "frist": plus_monate(heute(), 2),
                                   "tarif": 3, "gekauft": 3, "onr": 0, "bis": plus_monate(heute(), 5)}
        _log("%d Test-Handys erfunden (zusammen jetzt %d Geraete)" % (n, len(W()["geraete"])))
        _speichern()
        return len(W()["geraete"])
def zeit_setzen(offset_tage):
    with _sperre:
        if not TEST:
            return False
        W()["offset_tage"] = int(offset_tage)
        _log("Testzeit: +%d Tage (Tag %d)" % (W()["offset_tage"], heute()))
        _speichern()
        return True



def _uebersicht(w):
    h = heute()
    gs = [g for g in w["geraete"].values() if not g["name"].startswith("Test-Handy")]
    monat = time.strftime("%Y-%m")
    eingeloest = [c for c in w["codes"].values() if c.get("eingeloest")]
    q = w["rueck"].get("quittung")
    return {"aktiv": sum(1 for g in gs if g.get("ende_server") is not None and int(g["ende_server"]) >= h and not g.get("gesperrt")),
            "bald": sum(1 for g in gs if g.get("ende_server") is not None and 0 <= int(g["ende_server"]) - h <= 30),
            "codes_monat": sum(1 for c in eingeloest if tag_datum(c["eingeloest"]["tag"]).strftime("%Y-%m") == monat),
            "codes_offen": {str(m): sum(1 for c in w["codes"].values() if not c.get("eingeloest") and int(c["m"]) == m) for m in LAUFZEIT_STUFEN},
            "quittung": ({"tag": tag_datum(q["tag"]).strftime("%d.%m."), "zeit": q["zeit"], "heute": q["tag"] == h} if q else None),
            "rueck_zuletzt": w["rueck"].get("zuletzt"), "admin": bool(w.get("admin_hash")),
            "admin_geraet": _admin_geraet(w),
            "admin_vorschlag": _admin_vorschlag(w),
            "code_vorschlaege": _code_vorschlaege(w),
            "ks_anfrage": ks_mit_fingerabdruck(w.get("ks_anfrage"), w),
            "as_anfrage": as_mit_fingerabdruck(w.get("as_anfrage")), "app_pub": w.get("app_pub") or "",
            "ausweis_pruefen": w.get("ausweis_pruefen") or {},

            "anm_abweichung": {kk: {"adr": e.get("adr", ""), "name": e.get("name", ""), "nr": anm_erste_nr(e), "abw": (e.get("abw") or [{}])[-1]}
                               for kk, e in (w.get("anmeldungen") or {}).items() if e.get("abw_offen")},
            "rueck_weg": w["rueck"].get("weg"),
            "aktiv_zuviel": int((w.get("aktiv_srv") or {}).get("zuviel") or 0),
            "notfall": _notfall_stand(w), "wher": w.get("wher"),
            **_fahrt_uebersicht(w)}

def _kweg_block(w, ws_d, tag):

    kk = [k for k in (w.get("kurier_ueberall_weg") or {}) if len(k) == 8 and all(c in "0123456789abcdef" for c in k)][-500:]
    koerper = int(tag).to_bytes(4, "big") + len(kk).to_bytes(2, "big") + b"".join(bytes.fromhex(k) for k in kk)
    return koerper + K.ecdsa_signieren(ws_d, b"OKKW1" + koerper)


def _wna_pub(w, art, ziel_hex):

    aus = w.get("ausweise_k") or {}
    z = str(ziel_hex or "").lower()
    if art == 1:
        e = aus.get(z[:32])
    else:

        if art == 2:
            a2 = _geraet_kurier_adr(w, (w.get("geraete") or {}).get(z[:16]))
            e = aus.get(a2) if a2 else None
        else:
            k8 = z[:8] if art == 3 else ""
            tr = _ausweis_index(w).get(k8, []) if len(k8) == 8 else []
            e = aus[tr[0]] if len(tr) == 1 else None
    try:
        return bytes.fromhex(e["pub"]) if e and len(str(e.get("pub") or "")) == 130 else None
    except ValueError:
        return None


def _wna2_block(ws_d, art, ziel16, mid, tag, text, pub65):

    tx = str(text).encode("utf-8")[:1200]
    kopf = (bytes([int(art)]) + bytes(ziel16)[:16].ljust(16, bytes(1)) + int(mid).to_bytes(4, "big") + int(tag).to_bytes(4, "big")
            + b"\xff\xff")
    eph_d, eph_pub = K.schluesselpaar()
    k = K.hkdf(K.ecdh(eph_d, pub65), b"OKWN2", kopf + eph_pub, 64)
    ke, km = k[:32], k[32:]
    strom = b"".join(hmac.new(ke, b"WN2 s" + i.to_bytes(4, "big"), hashlib.sha256).digest() for i in range((len(tx) + 31) // 32))
    c = bytes(x ^ y for x, y in zip(tx, strom))
    mac = hmac.new(km, b"WN2 m" + kopf + eph_pub + len(c).to_bytes(2, "big") + c, hashlib.sha256).digest()[:16]
    koerper = kopf + eph_pub + len(c).to_bytes(2, "big") + c + mac
    return koerper + K.ecdsa_signieren(ws_d, b"OKWN2" + koerper)


def _wna_block(ws_d, art, ziel16, mid, tag, text):
    tx = str(text).encode("utf-8")[:1200]
    koerper = (bytes([int(art)]) + bytes(ziel16)[:16].ljust(16, bytes(1)) + int(mid).to_bytes(4, "big") + int(tag).to_bytes(4, "big")
               + len(tx).to_bytes(2, "big") + tx)
    return koerper + K.ecdsa_signieren(ws_d, b"OKWN1" + koerper)


def _kzu_block(w, ws_d):

    h = []
    for kk, e in list((w.get("kurier_sperre") or {}).items())[:2000]:
        z = str((e or {}).get("ziel") or "").lower()
        eintrag = ("a:" + z) if re.fullmatch(r"[0-9a-f]{32}", z) else ("k:" + str(kk).lower())
        h.append(hashlib.sha256(("OFFK3Y-Z1|" + eintrag).encode("ascii", "replace")).digest()[:12])
    koerper = int(jetzt_ms()).to_bytes(8, "big") + len(h).to_bytes(2, "big") + b"".join(h)
    return koerper + K.ecdsa_signieren(ws_d, b"OKZU1" + koerper)

def _minf_block(w, ws_d):

    x = next((x for x in reversed(w.get("ks_alle") or []) if re.fullmatch(r"v[0-9]{6,18}", str(x.get("v")))), None)
    if not x:
        return None
    v = x["v"].encode()
    k = int(jetzt_ms()).to_bytes(8, "big") + int(x.get("tag") or 0).to_bytes(4, "big") + bytes([len(v)]) + v.ljust(20, bytes(1))
    return k + K.ecdsa_signieren(ws_d, b"OKMF1" + k)

def _frei_bloecke(w, ws_d):

    grenze, z = jetzt_ms() - REG_TAGE * TAG_MS, {}
    for gid, t in (w.get("freigaben") or {}).items():
        z[gid] = max(int(t), z.get(gid, 0))
    for gid, g in w["geraete"].items():
        if int(g.get("entsperrt") or 0) > grenze:
            z[gid] = max(int(g["entsperrt"]), z.get(gid, 0))
    aus = []
    for gid, t in sorted(z.items(), key=lambda x: -x[1])[:200]:
        if t > grenze and re.fullmatch(r"[0-9a-f]{16}", gid):
            k = bytes.fromhex(gid) + int(t).to_bytes(8, "big")
            aus.append((b"FREI", k + K.ecdsa_signieren(ws_d, b"OKFR1" + k)))
    return aus




KAUS_MAX = 1000


TDVA_N = 300


def _tdva_block(w, ws_d, tag):

    v, a = [], []
    for gid, g in sorted(w["geraete"].items()):
        if len(gid) != 16:
            continue
        if g.get("gesperrt"):
            v.append(bytes.fromhex(gid)[:4])
            continue
        ende = int(g.get("bis") or 0)
        if g.get("ende_server") is not None:
            ende = min(ende, int(g["ende_server"]))
        if ende and ende < tag:
            a.append(bytes.fromhex(gid)[:4])
    v, a = v[:TDVA_N], a[:TDVA_N]
    d = int(tag).to_bytes(4, "big") + len(v).to_bytes(2, "big") + b"".join(v) + len(a).to_bytes(2, "big") + b"".join(a)
    return d + K.ecdsa_signieren(ws_d, b"OKVA1" + d)


def _paket_bloecke(w, ws_d, tag):

    wh = w.get("wher") or {}
    if wh.get("offen"):
        bl = [(b"WHER", int(wh["ab"]).to_bytes(4, "big") + bytes.fromhex(wh["k"][1:]))]
    else:
        bl = []
    if not wh.get("offen") or jetzt_ms() - int(wh.get("zeit") or 0) > 2 * TAG_MS:
        bl += [(b"KWEG", _kweg_block(w, ws_d, tag)), (b"KZU1", _kzu_block(w, ws_d))]
    bl.extend(_logbuch_bloecke(w, ws_d, tag))
    bl.append((b"TDVA", _tdva_block(w, ws_d, tag)))
    if int(w.get("tw_tag") or -1) == int(tag):
        bl.append((b"TNEU", int(tag).to_bytes(4, "big") + K.ecdsa_signieren(ws_d, b"OKTN1" + int(tag).to_bytes(4, "big"))))
    bl.extend(_frei_bloecke(w, ws_d))
    mf = _minf_block(w, ws_d)
    bl.append((b"MINF", mf or b""))
    offen = [(kb, e) for kb, e in (w.get("goldbrief_aktiv") or {}).items() if e.get("sig") and not e.get("ok") and kb not in (w.get("goldbrief_sperre") or {})]
    for kb, e in offen[:300]:
        bl.append((b"BSCH", bytes.fromhex(kb) + bytes.fromhex(e["adr"]) + K.von_b64u(e["sig"])))
    n_kaus = 0
    for adr, e in (w.get("ausweise_k") or {}).items():
        if not e.get("ok") and n_kaus < KAUS_MAX:
            bl.append((b"KAUS", bytes.fromhex(adr) + bytes.fromhex(e["pub"]) + int(e["tag"]).to_bytes(4, "big") + K.von_b64u(e["sig"])))
            n_kaus += 1
    n_gaus = 0
    for gid, g in w["geraete"].items():
        if not g.get("ga_ok") and not g.get("gesperrt") and n_gaus < 400:
            n_gaus += 1
            bl.append((b"GAUS", bytes.fromhex(gid) + K.von_b64u(geraet_ausweis(gid))))
    if w.get("brief_pub"):
        bl.append((b"BPUB", K.von_b64u(w["brief_pub"])))
    if w.get("app_pub"):
        bl.append((b"APUB", K.von_b64u(w["app_pub"])))
    for x in (w.get("ks_sig") or [])[-10:]:
        if int(x.get("tag") or 0) >= tag - 7:
            vb = str(x["v"]).encode("ascii")[:20]
            bl.append((b"KSIG", bytes.fromhex(x["d"]) + K.von_b64u(x["sig"]) + bytes([len(vb)]) + vb.ljust(20, bytes(1))))
    for x in w.get("nachrichten", []):
        if x["art"] in (1, 2, 3) and x["tag"] >= tag - NACHRICHT_TAGE:
            pub = _wna_pub(w, x["art"], x["ziel"])
            if pub:
                bl.append((b"WNA1", _wna2_block(ws_d, x["art"], bytes.fromhex(x["ziel"]), x["id"], x["tag"], x["text"], pub)))
            elif not x.get("status"):
                x["status"] = "ohne_kurier" if x["art"] == 2 else "ohne_ausweis"
    return bl


def _admin_vorschlag(w):

    a = w.get("srv_admin_v")
    if not a or a.get("gid") not in w["geraete"]:
        return None
    g = w["geraete"][a["gid"]]
    return {"gid": a["gid"], "name": g.get("name") or a["gid"][:8], "zeit": a.get("zeit")}


def ks_fingerabdruck(d, v):
    h = hashlib.sha256(("OKKS2|" + str(d) + "|" + str(v)).encode()).hexdigest()[:16].upper()
    return " ".join(h[i:i + 4] for i in range(0, 16, 4))


KS_INHALT_MAX = 60000
_KS_ZEILE = re.compile(r"^([0-9a-f]{64}) ([A-Za-z0-9_./-]{1,120})$")


def _ks_dateien(inhalt):

    zeilen = str(inhalt or "").split("\n")
    if not zeilen or not zeilen[0].startswith("v ") or zeilen[-1] != "":
        return None
    d = {}
    for z in zeilen[1:-1]:
        m = _KS_ZEILE.match(z)
        if not m:
            return None
        d[m.group(2)] = m.group(1)
    return d


def ks_liste(a, w):

    inh = (a or {}).get("inhalt")
    if not inh:
        return {"pruef": "fehlt"}
    if hashlib.sha256(inh.encode("utf-8")).hexdigest() != str(a.get("d")) or not inh.startswith("v " + str(a.get("v")) + "\n"):
        return {"pruef": "falsch"}
    neu_d = _ks_dateien(inh)
    if neu_d is None:
        return {"pruef": "falsch"}
    alt_d = _ks_dateien(((w or {}).get("ks_stand") or {}).get("inhalt"))
    if alt_d is None:
        return {"pruef": "erst", "geaendert": [], "neu": sorted(neu_d), "weg": [], "n": len(neu_d)}
    return {"pruef": "ok", "n": len(neu_d),
            "geaendert": sorted(p for p in neu_d if p in alt_d and alt_d[p] != neu_d[p]),
            "neu": sorted(p for p in neu_d if p not in alt_d),
            "weg": sorted(p for p in alt_d if p not in neu_d),
            "seit": (w.get("ks_stand") or {}).get("v", "")}
def ks_mit_fingerabdruck(a, w=None):
    if not a:
        return None
    return dict({k: v for k, v in a.items() if k != "inhalt"}, fp=ks_fingerabdruck(a["d"], a["v"]), liste=ks_liste(a, w))

def _schon_unterschrieben(w, d, v):
    return any(str(x.get("d")) == str(d) and str(x.get("v")) == str(v) for x in (w.get("ks_sig") or []))

def ksiegel(ja, fp=""):

    with _sperre:
        w = W()
        a = w.get("ks_anfrage")
        if not a:
            return False
        if ja and fp != ks_fingerabdruck(a["d"], a["v"]):
            _log("Kurier-Siegel NICHT unterschrieben: Anfrage hat sich seit der Anzeige geaendert (%s)" % a["v"])
            return False
        liste = ks_liste(a, w)
        if ja and liste["pruef"] not in ("ok", "erst"):
            _log("Kurier-Siegel NICHT unterschrieben: Dateiliste %s (%s)" % (liste["pruef"], a["v"]))
            return False
        w.pop("ks_anfrage", None)
        if ja:
            ws_d = int(w["ws_d"], 16)
            sig = K.ecdsa_signieren(ws_d, ("OKKS2|" + a["d"] + "|" + a["v"]).encode())
            w.setdefault("ks_sig", []).append({"d": a["d"], "v": a["v"], "sig": K.b64u(sig), "tag": heute()})
            del w["ks_sig"][:-10]
            w["ks_stand"] = {"v": a["v"], "d": a["d"], "inhalt": a["inhalt"]}
            w.setdefault("ks_alle", []).append({"v": a["v"], "d": a["d"], "tag": heute()})
            del w["ks_alle"][:-500]
            _log("Kurier-Siegel unterschrieben: %s (%d Dateien)" % (a["v"], int(a.get("n") or 0)))
        else:
            _log("Kurier-Siegel abgelehnt: %s" % a["v"])
        _speichern(aenderung=bool(ja))
        return True


def as_fingerabdruck(d, v):

    h = hashlib.sha256(("OKAS1|" + str(d) + "|" + str(v)).encode()).hexdigest()[:16].upper()
    return " ".join(h[i:i + 4] for i in range(0, 16, 4))

def as_mit_fingerabdruck(a):
    return dict(a, fp=as_fingerabdruck(a["d"], a["v"])) if a else None


def asiegel(ja, fp=""):

    with _sperre:
        w = W()
        a = w.get("as_anfrage")
        if not a:
            return False
        if ja and fp != as_fingerabdruck(a["d"], a["v"]):
            _log("App-Unterschrift NICHT gesetzt: Anfrage hat sich seit der Anzeige geaendert (%s)" % a["v"])
            return False
        w.pop("as_anfrage", None)
        if ja:


            sig = K.ecdsa_signieren_h(int(w["app_d"], 16), bytes.fromhex(a["d"]))
            w.setdefault("ks_sig", []).append({"d": a["d"], "v": ("APP-" + a["v"])[:20], "sig": K.b64u(sig), "tag": heute()})
            del w["ks_sig"][:-10]
            _log("App-Unterschrift gesetzt: %s" % a["v"])
        else:
            _log("App-Unterschrift abgelehnt: %s" % a["v"])
        _speichern(aenderung=bool(ja))
        return True


def code_vorschlag(h, ja):

    with _sperre:
        w = W()
        v = (w.get("code_v") or {}).pop(str(h), None)
        if not v:
            return False
        c, g = w["codes"].get(str(h)), w["geraete"].get(v["gid"])
        if ja and c and not c.get("eingeloest") and g:
            c["eingeloest"] = {"gid": v["gid"], "tag": int(v["tag"])}
            g["bis"] = plus_monate(max(int(g["bis"]), int(v["tag"])), int(c["m"]))
            g["codes_monate"] = int(g.get("codes_monate") or 0) + int(c["m"])
            _log("Aufladecode (%d Mon.) fuer %s bestaetigt -> hoechstens bis %s" % (int(c["m"]), v["gid"][:8], tag_datum(g["bis"]).strftime("%d.%m.%Y")))
            _speichern()
            return True
        _log("Aufladecode-Meldung fuer %s verworfen - Code bleibt offen" % v["gid"][:8])
        _speichern(aenderung=False)
        return True


def _code_vorschlaege(w):

    aus = []
    for h, v in (w.get("code_v") or {}).items():
        c, g = w["codes"].get(h), w["geraete"].get(v.get("gid"))
        if not c or c.get("eingeloest") or not g:
            continue
        ag = w["geraete"].get(v.get("abw") or "") or {}
        aus.append({"h": h, "m": int(c["m"]), "ende": str(c.get("code") or "")[-4:], "gid": v["gid"], "name": g.get("kunde") or g.get("name") or v["gid"][:8],
                    "tag_text": tag_datum(int(v["tag"])).strftime("%d.%m.%Y"), "zeit": v.get("zeit"),
                    "abw": (ag.get("kunde") or ag.get("name") or str(v.get("abw"))[:8]) if v.get("abw") else ""})
    return aus


def vorschlag(gid, art, ja, h=""):

    if art == "code":
        return code_vorschlag(h, ja)
    with _sperre:
        w = W()
        if art == "admin":
            a = w.pop("srv_admin_v", None)
            if ja and a and a.get("gid") in w["geraete"]:
                w["srv_admin"] = a
                _log("Admin-Geraet bestaetigt: %s" % a["gid"][:8])
            _speichern(aenderung=bool(ja))
            return True
        g = w["geraete"].get(str(gid))
        if not g or not g.get("verloren_v"):
            return False
        g.pop("verloren_v", None)
        _speichern(aenderung=False)
    if ja:
        return sperren(str(gid), True)
    return True


def _admin_geraet(w):

    a = w.get("srv_admin")
    if not a or a.get("gid") not in w["geraete"]:
        return None
    g = w["geraete"][a["gid"]]
    return {"gid": a["gid"], "name": g.get("name") or a["gid"][:8], "seit": tag_datum(int(a["tag"])).strftime("%d.%m.%Y")}


def codes_liste(voll=True):

    with _sperre:
        w = W()
        aus = []
        for h, c in sorted(w["codes"].items(), key=lambda x: -x[1]["erzeugt"]):
            e = c.get("eingeloest")
            aus.append({"code": c["code"] if voll else "", "ende": str(c["code"])[-4:], "m": c["m"], "erzeugt": c["erzeugt"],
                        "eingeloest": ({"tag": tag_datum(e["tag"]).strftime("%d.%m.%Y"), "name": w["geraete"].get(e["gid"], {}).get("name", e["gid"][:8])} if e else None)})
        return aus


def werkstatt_info():
    with _sperre:
        w = W()
        gs = []
        anzahl_test = sum(1 for g in w["geraete"].values() if g["name"].startswith("Test-Handy"))
        for gid, g in sorted(w["geraete"].items(), key=lambda x: x[1]["reg"]):
            if g["name"].startswith("Test-Handy"):
                continue
            bis = g.get("bis")
            gs.append({"gid": gid, "name": g["name"], "reg": g["reg"], "gesperrt": g.get("gesperrt", False),
                       "freigabe": w["freigaben"].get(gid), "bis": bis,
                       "bis_text": tag_datum(bis).strftime("%d.%m.%Y") if bis is not None else "",
                       "rest_tage": (int(bis) - heute()) if bis is not None else None,
                       "tarif": int(g.get("tarif") or 0), "gekauft": int(g.get("gekauft") or 0),
                       "fest": int(g.get("onr") or 0) > 0 and int(g.get("gekauft") or 0) == 0,
                       "aktiviert_text": tag_datum(g["aktiviert"]).strftime("%d.%m.%Y") if g.get("aktiviert") is not None else "",
                       "ende_text": tag_datum(g["ende_server"]).strftime("%d.%m.%Y") if g.get("ende_server") is not None else "",
                       "ende_rest": (int(g["ende_server"]) - heute()) if g.get("ende_server") is not None else None,
                       "frist_text": tag_datum(g["frist"]).strftime("%d.%m.%Y") if g.get("frist") is not None else "",
                       "res": g.get("res") or "",
                       "falsch": g.get("falsch"),
                       "verloren_v": g.get("verloren_v"),
                       "kurier_an": (g.get("kurier_an") or {}).get("an"),
                       "kurier_k": (g.get("kurier_an") or {}).get("k") or "",
                       "abgeholt_text": tag_datum(g["abgeholt"]).strftime("%d.%m.%Y") if g.get("abgeholt") else "",
                       "abgeholt_vor": (heute() - int(g["abgeholt"])) if g.get("abgeholt") else None,
                       "notaus_server": g.get("notaus_server"),
                       "nachrichten": [{"text": x["text"], "zeit": x["zeit"], "art": x["art"], "status": x.get("status") or "", "wie": x.get("wie") or "",
                                        "k": str(x.get("ziel") or "")[:8] if x["art"] == 1 else ""} for x in w.get("nachrichten", []) if x.get("gid") == gid][-3:],
                       "kurier_gebunden": _geraet_kurier_adr(w, g)[:8],
                       "handy": g.get("handy") or "",
                       "quanten": "ok" if g.get("qw_ok") else ("wartet" if g.get("qw") else ""),
                       "kunde": g.get("kunde") or ""})
        return {"aenderung": int(w.get("aenderung") or 0), "paket_aenderung": int(w.get("paket_aenderung") or -1),
                "tag": heute(), "offset_tage": w.get("offset_tage", 0), "jetzt": jetzt_ms(), "versatz_ms": TAG_VERSATZ_MS,
                "geraete": gs, "gesamt": len(w["geraete"]), "anzahl_test": anzahl_test, "ereignisse": w["ereignisse"][-25:],
                "wk_pub": w["wk_pub"], "ws_pub": w["ws_pub"], "erstellt": w.get("erstellt"), "test": TEST,
                "laufzeit_stufen": list(LAUFZEIT_STUFEN),
                "quanten_offen": len(_quanten_offen(w)), "quanten_alle": w.get("quanten_alle"),
                "pruefziffer": True,
                "probleme": [dict(p, status=[(x.get("status") or "") for x in w.get("nachrichten", []) if x["id"] in [a.get("nr") for a in p.get("antworten", [])]])
                             for p in w.get("probleme", []) if not p.get("erledigt")][-50:],
                "vorrat_tage": int(w.get("vorrat_tage") or 1), "vorrat_wirksam": vorrat_tage_wirksam(w),
                "vorrat_bis_text": tag_datum(w["vorrat_bis"]).strftime("%d.%m.%Y") if w.get("vorrat_bis") else "",
                "warteliste": [dict(e) for e in _warteliste()],
                "vorbereitung": (dict(_warteliste()[0]) if _warteliste() else None),
                "uebersicht": _uebersicht(w),
                "kuriere": [{"k": kk, "name": (w.get("kurier_namen") or {}).get(kk) or v.get("name") or "",
                             "vor": (heute() - int(v["zuletzt"])) if v.get("zuletzt") is not None else None}
                            for kk, v in sorted((w.get("kuriere") or {}).items(), key=lambda x: -int(x[1].get("zuletzt") or 0))],
                "kurier_namen": dict(w.get("kurier_namen") or {}),
                "kurier_seit": dict(w.get("kurier_seit") or {}),
                "anmeldungen": {kk: dict(v, adr=None) for kk, v in (w.get("anmeldungen") or {}).items()},
                "kurier_sperre": {kk: {"seit": v.get("seit")} for kk, v in (w.get("kurier_sperre") or {}).items()},
                "kurier_ueberall_weg": dict(w.get("kurier_ueberall_weg") or {}),
                "offline_kuriere": dict(w.get("offline_kuriere") or {}),
                "kurier_nachrichten": [{"k": (x["ziel"] if x["art"] == 3 else x["ziel"][:8]), "text": x["text"], "zeit": x["zeit"], "status": x.get("status") or "", "antwort": x["art"] == 1}
                                       for x in w.get("nachrichten", []) if x["art"] in (1, 3)][-100:],


                "ausweis_kuriere_n": len(w.get("ausweise_k") or {}),
                "ca_fp": _ca_fingerabdruck(),
                "rueck_srv": _rueck_srv_info(w),
                "neuanfang": _neuanfang_info(w),
                "online": _online_info(w),
                "kurier_url": os.environ.get("QRK_KURIER_URL", "").strip() or "https://offk3y.de"}


def ausweis_kuriere():

    with _sperre:
        w = W()
        nm, am = w.get("kurier_namen") or {}, w.get("anmeldungen") or {}
        return {"ok": True, "kuriere": [{"k": a[:8], "name": nm.get(a[:8]) or (am.get(a[:8]) or {}).get("name") or ""}
                                        for a in sorted(w.get("ausweise_k") or {}) if re.fullmatch(r"[0-9a-f]{32}", a)]}

def _ca_fingerabdruck():

    try:
        z = _tresor.inhalt.get("zert")
        if not z:
            return ""
        h = hashlib.sha256(base64.b64decode(z["ca_der"])).hexdigest().upper()
        return " ".join(h[i:i + 2] for i in range(0, 64, 2))
    except Exception:
        return ""




NEU1_TAGE = 7
NEUANFANG_WORT = "NEUANFANG"




SYSTEM_ADR = ("a" * 32, "b" * 32)


def _neuanfang_bloecke(w, tag):
    na = w.get("neuanfang")
    if not na or not na.get("sig"):
        return []

    if na.get("quittiert") and int(tag) > int(na.get("tag") or 0) + NEU1_TAGE:
        return []
    return [(b"NEU1", _neu1_koerper(na) + K.von_b64u(na["sig"]))]
def altlasten_weg():
    with _sperre:
        w = W()
        n_codes = len(w.get("codes") or {})
        w["codes"] = {}
        sp, L, n_gesperrt = w.setdefault("goldbrief_sperre", {}), w.setdefault("nachrichten", []), 0
        for x in w.get("goldbrief_buch") or []:
            kb = str(x.get("i") or "").lower()
            if re.fullmatch(r"[0-9a-f]{16}", kb) and kb not in sp:
                nr = int(w.get("nachricht_nr") or 0) + 1
                w["nachricht_nr"] = nr
                L.append({"id": nr, "art": 8, "ziel": kb, "gid": "", "text": "", "zeit": jetzt_ms(), "tag": heute()})
                sp[kb] = jetzt_ms()
                n_gesperrt += 1
        if n_gesperrt > 150:
            return None, "Zu viele Goldbriefe auf einmal (%d) - bitte melden." % n_gesperrt
        w["nachrichten"] = [x for x in L if x["tag"] >= heute() - NACHRICHT_TAGE][-200:]
        n_briefe = len(w.get("goldbrief_buch") or [])
        w["goldbrief_buch"], w["goldbrief_aktiv"] = [], {}
        _log("ALTLASTEN WEG: %d Aufladecodes geloescht, %d Goldbriefe aus der Liste (%d beim Server gesperrt) - Tagespaket heute zum Server bringen"
             % (n_codes, n_briefe, n_gesperrt))
        _speichern()
    return {"ok": True, "codes": n_codes, "goldbriefe": n_briefe, "gesperrt": n_gesperrt}, None
def _neu1_koerper(na):
    adr = [a for a in na.get("adr") or [] if re.fullmatch(r"[0-9a-f]{32}", a)][:AKTIV_MAX]
    return int(na["aend"]).to_bytes(8, "big") + len(adr).to_bytes(2, "big") + b"".join(bytes.fromhex(a) for a in adr)

def _online_admin_adr(w):
    a = str((w.get("online") or {}).get("adr") or "").lower()
    return a if re.fullmatch(r"[0-9a-f]{32}", a) else ""

def _neuanfang_info(w):
    na = w.get("neuanfang")
    a = w.get("aktiv_srv") or {}
    return {"gemacht": tag_datum(int(na["tag"])).strftime("%d.%m.%Y") if na else "", "behalten": len([a for a in (na or {}).get("adr") or [] if a not in SYSTEM_ADR]),
            "aktiv_zeit": a.get("zeit"), "aktiv_n": len(a.get("adr") or []), "aktiv_zuviel": int(a.get("zuviel") or 0),
            "neu1_unterwegs": bool(na and na.get("sig") and not na.get("quittiert"))}

def neuanfang_liste():

    with _sperre:
        w = W()
        aktiv = set((w.get("aktiv_srv") or {}).get("adr") or [])
        aus, am, nm = w.get("ausweise_k") or {}, w.get("anmeldungen") or {}, w.get("kurier_namen") or {}
        adm = _online_admin_adr(w)
        voll = set(a for a in aus if re.fullmatch(r"[0-9a-f]{32}", a)) | aktiv | ({adm} if adm else set())
        voll |= set(str(e.get("adr") or "") for e in am.values() if re.fullmatch(r"[0-9a-f]{32}", str(e.get("adr") or "")))
        voll -= set(SYSTEM_ADR)
        liste = []
        for a in sorted(voll, key=lambda x: (x != adm, x)):
            kk = a[:8]
            liste.append({"adr": a, "k": kk, "name": nm.get(kk) or (am.get(kk) or {}).get("name") or "", "aktiv": a in aktiv,
                          "ausweis": a in aus, "anm": (am.get(kk) or {}).get("adr") == a, "admin": a == adm})
        nur_nr = set(list((w.get("kuriere") or {}).keys()) + list(nm.keys()) + list(am.keys()) + list((w.get("offline_kuriere") or {}).keys()))
        nur_nr -= set(a[:8] for a in voll)
        for kk in sorted(nur_nr):
            if re.fullmatch(r"[0-9a-f]{8}", kk):
                liste.append({"adr": "", "k": kk, "name": nm.get(kk) or (am.get(kk) or {}).get("name") or "", "aktiv": False, "ausweis": False, "anm": False})
        return {"ok": True, "kuriere": liste, "geraete": len(w["geraete"]), "aktiv_zeit": (w.get("aktiv_srv") or {}).get("zeit"),
                "aktiv_n": len(aktiv), "aktiv_zuviel": int((w.get("aktiv_srv") or {}).get("zuviel") or 0), "admin": adm,
                "max": AKTIV_MAX - len(SYSTEM_ADR)}

def neuanfang(behalten, wort):
    if str(wort or "").strip().upper() != NEUANFANG_WORT:
        return None, "Zum Bestätigen das Wort NEUANFANG eintippen."
    nl = neuanfang_liste()
    if not nl.get("aktiv_zeit"):
        return None, ("Noch keine Liste der aktiven Kuriere vom Server – erst einen Rückfilm lesen, der sie enthält "
                      "(der Server schickt sie, sobald sich die Liste ändert). Ohne sie wäre die Auswahl blind.")
    if nl.get("aktiv_zuviel"):
        return None, ("Der Server meldet %d aktive Kuriere – in einen Neuanfang passen höchstens %d. So nicht möglich." % (nl["aktiv_zuviel"], nl["max"]))
    bek = set(x["adr"] for x in nl["kuriere"] if x["adr"])
    keep = set(str(a).lower() for a in (behalten or []) if isinstance(a, str) and str(a).lower() in bek)
    if nl.get("admin") and nl["admin"] not in keep:
        return None, ("Der Admin-OFFK3Y der Online-Werkstatt (" + nl["admin"][:8].upper() + ") muss angekreuzt bleiben – sonst löscht der Server "
                      "alles zu ihm und die Online-Werkstatt geht nicht mehr. Haken wieder setzen.")
    keep = sorted(keep | set(SYSTEM_ADR))
    if len(keep) > AKTIV_MAX:
        return None, "Zu viele Kuriere angekreuzt (%d) – höchstens %d passen in einen Neuanfang." % (len(keep) - len(SYSTEM_ADR), nl["max"])
    KK = set(a[:8] for a in keep if a not in SYSTEM_ADR)
    with _sperre:
        w = W()
        n_g, h = len(w["geraete"]), heute()

        w["geraete"], w["freigaben"], w["papierkorb"], w["tage"] = {}, {}, [], {}

        w["nachrichten"] = [x for x in (w.get("nachrichten") or []) if x.get("art") in (1, 6) and str(x.get("ziel") or "") in SYSTEM_ADR]
        w["auftraege"], w["verloren_ids"], w["code_v"] = [], [], {}
        for k in ("srv_admin", "srv_admin_v", "quanten_alle", "vorrat_neu_bis", "vorrat_neu_gebaut", "aktiv_srv"):
            w.pop(k, None)
        w["codes"] = {hh: c for hh, c in (w.get("codes") or {}).items() if not c.get("eingeloest")}
        w["gestern_aus"], w["tw_tag"] = h, h
        w["warteliste"] = [e for e in (w.get("warteliste") or []) if not re.fullmatch(r"[0-9a-f]{32}", str(e.get("adr") or "")) or e["adr"] in keep]

        w["ausweise_k"] = {a: e for a, e in (w.get("ausweise_k") or {}).items() if a in keep}
        w["ausweis_pruefen"] = {a: e for a, e in (w.get("ausweis_pruefen") or {}).items() if a in keep}
        w["anmeldungen"] = {kk: e for kk, e in (w.get("anmeldungen") or {}).items() if kk in KK and str(e.get("adr") or "") in keep}
        w["kuriere"] = {kk: e for kk, e in (w.get("kuriere") or {}).items() if kk in KK}
        w["kurier_namen"] = {kk: n for kk, n in (w.get("kurier_namen") or {}).items() if kk in KK}
        w["kurier_sperre"] = {kk: e for kk, e in (w.get("kurier_sperre") or {}).items() if kk in KK}
        w["goldbrief_aktiv"] = {kb: e for kb, e in (w.get("goldbrief_aktiv") or {}).items() if str(e.get("kk") or "") in KK}
        w["probleme"] = [p for p in (w.get("probleme") or []) if str(p.get("adr") or "") in keep]
        w["offline_kuriere"], w["kurier_weg"], w["kurier_ueberall_weg"] = {}, {}, {}
        w.pop("erlaubt", None)

        w["aenderung"] = int(w.get("aenderung") or 0) + 1
        w["neuanfang"] = {"aend": w["aenderung"], "adr": keep, "tag": h, "zeit": jetzt_ms()}
        w["neuanfang"]["sig"] = K.b64u(K.ecdsa_signieren(int(w["ws_d"], 16), b"OKNEU1" + _neu1_koerper(w["neuanfang"])))
        w["ereignisse"] = []
        _log("NEUANFANG: %d Geraete und alle nicht behaltenen Kuriere geloescht, %d Kuriere behalten (+ Homepage-Support/-Bestellungen) - Tagespaket heute zum Server bringen"
             % (n_g, len(keep) - len(SYSTEM_ADR)))
        _speichern(aenderung=False)
    return {"ok": True, "geloescht_geraete": n_g, "behalten": len(keep) - len(SYSTEM_ADR), "aend": w["neuanfang"]["aend"]}, None




NOTFALL_ORDNER = r"C:\OffKey-PunktNull"
NOTFALL_ALT_TAGE = 8
beenden_fn = None


def notfall_ordner():
    return (os.environ.get("QRK_PUNKTNULL") or os.path.join(os.environ.get("QRK_DATEN", "."), "punktnull")) if TEST or os.environ.get("QRK_TEST") == "1" else NOTFALL_ORDNER


def _notfall_stand(w):

    n = w.get("notfall") or {}
    z = int(n.get("zeit") or 0)
    return {"zeit": z, "stick": n.get("stick") or "", "datei": n.get("datei") or "",
            "geraete": sum(1 for g in w["geraete"].values() if int(g.get("reg") or 0) > z and not str(g.get("name")).startswith("Test-Handy")),
            "ausweise": sum(1 for e in (w.get("ausweise_k") or {}).values() if int(e.get("zeit") or 0) > z),
            "alt": bool(z) and jetzt_ms() - z > NOTFALL_ALT_TAGE * TAG_MS}


def notfall_uebersicht():
    with _sperre:
        stand = _notfall_stand(W())
    return {"ok": True, "stand": stand, "laufwerke": NK.laufwerke(), "kopien": NK.kopien_suchen(), "ordner_da": os.path.isdir(notfall_ordner())}

def notfall_kopieren(laufwerk):
    try:
        with _sperre:
            inhalt = json.loads(json.dumps(_tresor.inhalt))
            schluessel = (_tresor.salz, _tresor.k_enc, _tresor.k_mac)
            zeit = jetzt_ms()
        r = NK.kopie_schreiben(str(laufwerk), inhalt, notfall_ordner(), *schluessel, zeit)
    except NK.KopieFehler as e:
        return {"ok": False, "fehler": str(e)}
    with _sperre:
        W()["notfall"] = {"zeit": zeit, "stick": r["stick"], "datei": r["datei"]}
        _log("Notfall-Kopie auf %s geschrieben und geprueft (%d Schluesseldateien)" % (r["stick"] or r["laufwerk"], r["schluessel"]))
        _speichern(aenderung=False)
    return dict(r, ok=True)


def notfall_wiederherstellen(pfad, passwort):

    try:
        with _sperre:
            schluessel = (_tresor.salz, _tresor.k_enc, _tresor.k_mac)
        k = NK.kopie_oeffnen(str(pfad), str(passwort or "") or None, schluessel)
        notfall_einsetzen(_tresor, k)
    except NK.KopieFehler as e:
        return {"ok": False, "fehler": str(e), "passwort": True}
    if beenden_fn:
        beenden_fn()
    return {"ok": True, "stand": k["stand"], "schluessel": len(k["dateien"])}

def notfall_einsetzen(tresor, k):

    NK.ordner_schreiben(notfall_ordner(), k["dateien"])
    tag_kopie = (k["stand"] - TAG_VERSATZ_MS) // TAG_MS
    tag_heute = (int(time.time() * 1000) - TAG_VERSATZ_MS) // TAG_MS
    NK.startklar(k["inhalt"], k["stand"], tag_kopie, tag_heute)
    with _sperre or contextlib.nullcontext():
        tresor.ersetzen(k["inhalt"], k["salz"], k["k_enc"], k["k_mac"])

def _wh_offen(w):
    return bool((w.get("wher") or {}).get("offen"))


def _wh_pruefen(art, b, ws_pub):

    if art == "KAUS" and len(b) == 149 and K.ecdsa_pruefen(ws_pub, b"OKKA1" + b[:85], b[85:]):
        return {"adr": b[:16].hex(), "pub": b[16:81].hex(), "tag": int.from_bytes(b[81:85], "big"), "sig": K.b64u(b[85:])}
    if art == "KSIG" and len(b) == 117 and b[96] <= 20:
        d, v = b[:32].hex(), b[97:97 + b[96]].decode("ascii", "replace")
        if re.fullmatch(r"v[0-9]{6,18}", v) and K.ecdsa_pruefen(ws_pub, ("OKKS2|" + d + "|" + v).encode(), b[32:96]):
            return {"d": d, "v": v, "sig": K.b64u(b[32:96])}
    if art in ("KWEG", "KZU1", "TDVA") and len(b) > 64:
        marke, kopf, je = {"KWEG": (b"OKKW1", 4, 4), "KZU1": (b"OKZU1", 8, 12), "TDVA": (b"OKVA1", 4, 4)}[art]
        n = int.from_bytes(b[kopf:kopf + 2], "big")
        if K.ecdsa_pruefen(ws_pub, marke + b[:-64], b[-64:]) and len(b) - 64 >= kopf + 2 + n * je:
            return {"liste": [b[kopf + 2 + i * je:kopf + 2 + (i + 1) * je].hex() for i in range(n)]}
    if art == "GAUS" and len(b) == 72:
        return {"gid": b[:8].hex()}
    return None

def _wh_uebernehmen(w, art, e):
    z, neu = w["wher"]["zurueck"], 0
    if art == "KAUS":
        aus = w.setdefault("ausweise_k", {})
        alt = aus.get(e["adr"])
        if alt and (alt.get("pub") == e["pub"] or int(alt.get("tag") or 0) >= e["tag"]):
            return False
        aus[e["adr"]] = {"pub": e["pub"], "tag": e["tag"], "sig": e["sig"], "quelle": "wiederhergestellt", "zeit": jetzt_ms(), "ok": True}
        for f in ("ausweis_pruefen", "aus_wartet"):
            (w.get(f) or {}).pop(e["adr"], None)
        logbuch_eintragen(w, e["adr"], e["pub"], e["tag"])
        neu = 1
    elif art == "KSIG":
        if not _ks_bekannt(w, e["v"], e["d"]):
            w.setdefault("ks_alle", []).append({"v": e["v"], "d": e["d"], "tag": 0})
            w.setdefault("ks_sig", []).append({"d": e["d"], "v": e["v"], "sig": e["sig"], "tag": 0})
            w["ks_sig"] = sorted(w["ks_sig"], key=lambda x: int(re.sub(r"\D", "", str(x["v"])) or 0))[-10:]
            neu = 1
    elif art == "KWEG":
        weg = w.setdefault("kurier_ueberall_weg", {})
        for kk in e["liste"]:
            if kk not in weg:
                weg[kk] = jetzt_ms()
                neu += 1
    elif art == "KZU1":
        sp, h = w.setdefault("kurier_sperre", {}), set(e["liste"])
        wert = lambda t: hashlib.sha256(("OFFK3Y-Z1|" + t).encode("ascii")).digest()[:12].hex()
        for adr in (w.get("ausweise_k") or {}):
            if adr[:8] not in sp and wert("a:" + adr) in h:
                sp[adr[:8]] = {"seit": jetzt_ms(), "ziel": adr}
                neu += 1
        for kk in set(w.get("kuriere") or {}) | set(w.get("anmeldungen") or {}) | set(a[:8] for a in (w.get("ausweise_k") or {})):
            if kk not in sp and wert("k:" + kk) in h:
                sp[kk] = {"seit": jetzt_ms(), "ziel": kk}
                neu += 1
    elif art == "TDVA":
        kurz = set(e["liste"])
        for gid, g in w["geraete"].items():
            if gid[:8] in kurz and not g.get("gesperrt"):
                g["gesperrt"] = True
                neu += 1
    elif art == "GAUS":
        if e["gid"] not in w["geraete"] and e["gid"] not in w["wher"]["fehlt"] and not any(x.get("gid") == e["gid"] for x in w.get("papierkorb") or []):
            w["wher"]["fehlt"] = (w["wher"]["fehlt"] + [e["gid"]])[-500:]
        return False
    if neu:
        z[art] = int(z.get(art) or 0) + neu
    return bool(neu)


def _wh_laufzeit(w, gid, gekauft, onr, bis, frist):

    g = w["geraete"].get(gid)
    if not g:
        return False
    _lizenz_umstellen(g)
    vorher = (g["gekauft"], g.get("onr"), g["bis"], g["frist"])
    if onr > int(g.get("onr") or 0):
        g.update(gekauft=gekauft, onr=onr, bis=bis)
    elif gekauft > int(g["gekauft"]):
        g.update(gekauft=gekauft, bis=max(int(g["bis"]), bis))
    g["frist"] = max(int(g["frist"]), frist)
    if vorher == (g["gekauft"], g.get("onr"), g["bis"], g["frist"]):
        return False
    w["wher"]["zurueck"].setdefault("laufzeit", []).append("%s bis %s" % (g.get("kunde") or g.get("name") or gid[:8], tag_datum(g["bis"]).strftime("%d.%m.%Y")))
    _log("Wiederhergestellt: Laufzeit %s laut Server bis %s" % (gid[:8], tag_datum(g["bis"]).strftime("%d.%m.%Y")))
    return True


def _wh_code(w, h, m):
    if h in w["codes"]:
        return False
    w["codes"][h] = {"m": m, "code": "", "erzeugt": jetzt_ms()}
    w["wher"]["zurueck"]["codes"] = int(w["wher"]["zurueck"].get("codes") or 0) + 1
    return True


def notfall_gesehen():
    with _sperre:
        if _wh_offen(W()):
            return False
        W().pop("wher", None)
        _speichern(aenderung=False)
        return True



def get(weg, abfrage):

    if weg == "/w/api/sperre":
        return 200, {"zu": _film_sperre["zu"], "pin_gesetzt": pin_gesetzt()}
    if weg == "/w/api/tag/info" and _film_sperre["zu"]:
        i = werkstatt_info()
        return 200, {"gesperrt": True, "tag": i["tag"], "aenderung": i["aenderung"], "paket_aenderung": i["paket_aenderung"]}
    if weg == "/w/api/tag/info":
        return 200, werkstatt_info()
    if weg == "/w/api/notfall":
        return 200, notfall_uebersicht()
    if weg == "/w/api/goldbriefe":
        return 200, goldbriefe_liste()
    if weg == "/w/api/codes":
        return 200, {"codes": codes_liste(voll=False), "verdeckt": True}
    if weg == "/w/api/tag/paket":
        tag, roh, n = paket_erzeugen()
        return 200, {"tag": tag, "n": n, "bytes": len(roh), "sha": hashlib.sha256(roh).hexdigest(), "b64": K.b64u(roh),
                     "ws_pub": ws_pub_b64u()}
    return None







PIN_MIN = 6
PIN_RUNDEN = 300000
PIN_FEHL_MAX = 5
PIN_SPERRE_S = 300
_pin_fehl = {"n": 0, "bis": 0.0}
_film_sperre = {"zu": False}
SPERRE_OFFEN_GET = ("/w/api/sperre", "/w/api/tag/info", "/w/api/tag/paket", "/w/api/update", "/w/api/update/basen", "/w/api/update/erledigt",
                    "/w/api/appupdate", "/w/api/appupdate/liste", "/w/api/appupdate/erledigt")
SPERRE_OFFEN_POST = ("/w/api/rueck", "/w/api/sperre/zu", "/w/api/sperre/auf")


def _pin_hash(pin, salz, runden):
    return hashlib.pbkdf2_hmac("sha256", str(pin).encode("utf-8"), salz, int(runden), 32).hex()


def pin_gesetzt():
    with _sperre:
        return bool((W().get("pin") or {}).get("hash"))


def pin_setzen(pin):

    pin = str(pin or "")
    if len(pin) < PIN_MIN:
        raise ValueError("PIN zu kurz")
    salz = secrets.token_bytes(16)
    h = _pin_hash(pin, salz, PIN_RUNDEN)
    with _sperre:
        W()["pin"] = {"salz": K.b64u(salz), "runden": PIN_RUNDEN, "hash": h, "seit": jetzt_ms()}
        _log("Werkstatt-PIN festgelegt")
        _speichern(aenderung=False)


def pin_pruefen(pin):
    if time.time() < _pin_fehl["bis"]:
        return "Zu viele falsche Eingaben – bitte %d Sekunden warten." % int(_pin_fehl["bis"] - time.time() + 1)
    with _sperre:
        p = dict(W().get("pin") or {})
    if not p.get("hash"):
        return "Werkstatt-PIN fehlt – Werkstatt neu starten und die PIN im schwarzen Fenster festlegen."
    ist = _pin_hash(str(pin or ""), K.von_b64u(p["salz"]), int(p.get("runden") or PIN_RUNDEN))
    if hmac.compare_digest(ist, p["hash"]):
        _pin_fehl["n"] = 0
        return None
    _pin_fehl["n"] += 1
    if _pin_fehl["n"] >= PIN_FEHL_MAX:
        _pin_fehl.update({"n": 0, "bis": time.time() + PIN_SPERRE_S})
    with _sperre:
        _log("Werkstatt-PIN FALSCH eingegeben (Vollbild-Sperre)")
    return "PIN falsch."


def gesperrt():
    return _film_sperre["zu"]

def sperre_erlaubt(weg, art):

    if not _film_sperre["zu"]:
        return True
    return weg in (SPERRE_OFFEN_GET if art == "GET" else SPERRE_OFFEN_POST)


SPERRE_ANTWORT = {"ok": False, "gesperrt": True, "fehler": "Werkstatt gesperrt (Vollbild verlassen) – bitte die Werkstatt-PIN eingeben."}



def post(weg, d):
    if weg == "/w/api/sperre/zu":
        if not _film_sperre["zu"]:
            _film_sperre["zu"] = True
            with _sperre:
                _log("Werkstatt gesperrt (Vollbild)")
        return 200, {"ok": True, "zu": True}
    if weg == "/w/api/sperre/auf":
        f = pin_pruefen(d.get("pin"))
        if f:
            return 200, {"ok": False, "fehler": f, "zu": True}
        _film_sperre["zu"] = False
        with _sperre:
            _log("Werkstatt entsperrt (PIN)")
        return 200, {"ok": True, "zu": False}
    if weg == "/w/api/notfall/kopie":
        return 200, notfall_kopieren(d.get("laufwerk", ""))
    if weg == "/w/api/notfall/zurueck":
        return 200, notfall_wiederherstellen(d.get("pfad", ""), d.get("passwort", ""))
    if weg == "/w/api/notfall/gesehen":
        return 200, {"ok": notfall_gesehen()}
    if weg == "/w/api/online/einrichten":
        r, f = online_einrichten(d.get("code", ""))
        erg = {"ok": r is not None, "fehler": f, "schritt": r}
        if r == "bestaetigen":
            with _sperre:
                n = (W().get("online") or {}).get("neu") or {}
                erg.update({"admin_k": (n.get("adr") or "")[:8], "schluessel_k": _auth_kennung(n["auth"]) if n.get("auth") else ""})
        return 200, erg
    if weg == "/w/api/online/bestaetigen":
        r, f = online_bestaetigen(bool(d.get("ja")), str(d.get("admin_k") or ""))
        return 200, {"ok": r is not None, "fehler": f, "schritt": r}
    if weg == "/w/api/online/widerrufen":
        online_widerrufen()
        return 200, {"ok": True}
    if weg == "/w/api/online/auftrag":
        e, f = online_ausfuehren(str(d.get("id", "")), bool(d.get("ja")))
        return 200, {"ok": e is not None, "fehler": f}
    if weg == "/w/api/tag/qr_paket":
        return 200, qr_paket()
    if weg == "/w/api/tag/qr_geraet":
        e, f = qr_geraet(d.get("b64", ""))
        return 200, e if e else {"ok": False, "fehler": f}
    if weg == "/w/api/tag/quanten_qr":
        t, f = quanten_qr(d.get("gid", ""))
        return 200, {"ok": t is not None, "qr": t or "", "fehler": f}
    if weg == "/w/api/tag/admin_code":
        t, f = admin_code(d.get("gid", ""))
        return 200, {"ok": t is not None, "qr": t or "", "fehler": f}
    if weg == "/w/api/tag/quanten_ok":
        e, f = quanten_bestaetigen(d.get("gid", ""), d.get("zahl", ""))
        return 200, {"ok": e is not None, "fehler": f, **(e or {})}
    if weg == "/w/api/tag/vorbereiten":
        if "loeschen" in d:
            return 200, {"ok": vorbereitung_weg(str(d.get("loeschen") or "")), "fehler": None}
        if d.get("weg"):
            vorbereitung_weg()
            return 200, {"ok": True}
        v, f = vorbereitung_setzen(d.get("tarif"), d.get("code", ""), d.get("kunde", ""))
        return 200, {"ok": v is not None, "fehler": f, "vorbereitung": v}
    if weg == "/w/api/tag/vorrat":
        t = vorrat_setzen(d.get("tage"))
        return 200, {"ok": t is not None, "tage": t, "wirksam": vorrat_tage_wirksam(), "fehler": None if t else "1 bis %d Tage" % VORRAT_MAX_TAGE}
    if weg == "/w/api/tag/problem":
        p, f = problem_antworten(d.get("id", 0), d.get("text", ""), bool(d.get("erledigt")))
        return 200, {"ok": p is not None, "fehler": f}
    if weg == "/w/api/tag/nachricht":
        e, f = nachricht_setzen(d.get("gid", ""), d.get("ziel", "geraet"), d.get("text", ""), str(d.get("k") or ""))
        return 200, {"ok": e is not None, "fehler": f}
    if weg == "/w/api/tag/zuruecknehmen":
        ok, f = geraet_zuruecknehmen(d.get("gid", ""))
        return 200, {"ok": bool(ok), "fehler": f}
    if weg == "/w/api/tag/reserviert":
        a, f = reservierung_setzen(d.get("gid", ""), d.get("code", ""))
        return 200, {"ok": a is not None, "fehler": f, "res": a or ""}
    if weg == "/w/api/tag/wechseln":
        tagesschluessel_wechseln("von Hand")
        return 200, {"ok": True}
    if weg == "/w/api/goldbriefe/sperren":
        ok, fehler = goldbrief_sperren(d.get("i"), bool(d.get("an")))
        return 200, {"ok": bool(ok), "fehler": fehler}
    if weg == "/w/api/goldbriefe/neu":
        return goldbriefe_pdf(d.get("anzahl"))
    if weg == "/w/api/goldbriefe/zeigen":
        return 200, goldbrief_zeigen()
    if weg == "/w/api/codes":
        return 200, {"ok": True, "codes": codes_liste(voll=True)}
    if weg == "/w/api/codes/neu":
        c = codes_erzeugen(d.get("monate", 0), d.get("anzahl", 10))
        return 200, {"ok": c is not None, "codes": c or [], "alle": codes_liste(voll=True) if c is not None else []}
    if weg == "/w/api/tag/ausweis_kuriere":
        return 200, ausweis_kuriere()
    if weg == "/w/api/admin/neu":
        return 200, {"ok": True, "code": admin_code_neu()}
    if weg == "/w/api/tag/mehrere":
        n = mehrere(d.get("gids") or [], str(d.get("aktion", "")), d.get("monate", 0))
        return 200, {"ok": n > 0, "anzahl": n}
    if weg == "/w/api/rueck/srv":
        return 200, {"ok": rueck_srv_bestaetigen(str(d.get("fp") or ""), bool(d.get("ja")))}
    if weg == "/w/api/tag/neuanfang/liste":
        return 200, neuanfang_liste()
    if weg == "/w/api/tag/altlasten":
        if str(d.get("wort", "")).strip().upper() != "WEG":
            return 200, {"ok": False, "fehler": "Bitte das Wort WEG eintippen."}
        e, f = altlasten_weg()
        return 200, e if e else {"ok": False, "fehler": f}
    if weg == "/w/api/tag/neuanfang":
        e, f = neuanfang(d.get("behalten") or [], d.get("wort", ""))
        return 200, e if e else {"ok": False, "fehler": f}
    if weg == "/w/api/rueck":
        r = rueck_annehmen(d.get("b64", ""))
        if r.get("ok"):
            r["auto"] = online_auto()
        return 200, r
    if weg == "/w/api/tag/frist":
        f = frist_erneuern(d.get("gid", ""))
        return 200, {"ok": f is not None, "frist_text": tag_datum(f).strftime("%d.%m.%Y") if f is not None else ""}
    if weg == "/w/api/tag/tarif":
        bis = tarif_setzen(d.get("gid", ""), d.get("monate", 0))
        return 200, {"ok": bis is not None}
    if weg == "/w/api/tag/laufzeit":
        if "rest_tage" in d:
            bis = laufzeit_rest(d.get("gid", ""), d.get("rest_tage"))
            return 200, {"ok": bis is not None, "bis": bis, "bis_text": tag_datum(bis).strftime("%d.%m.%Y") if bis is not None else ""}
        bis = laufzeit(d.get("gid", ""), d.get("monate", 0), bool(d.get("verlaengern", True)))
        return 200, {"ok": bis is not None, "bis": bis, "bis_text": tag_datum(bis).strftime("%d.%m.%Y") if bis is not None else ""}
    if weg == "/w/api/tag/freigeben":
        return 200, {"ok": freigeben(d.get("gid", ""))}
    if weg == "/w/api/tag/knachricht":
        e, f = kurier_nachricht(d.get("k", ""), d.get("text", ""))
        return 200, {"ok": e is not None, "fehler": f}
    if weg == "/w/api/tag/ksperre":
        e, f = kurier_sperren(d.get("k", ""), bool(d.get("an")))
        return 200, {"ok": f is None, "fehler": f}
    if weg == "/w/api/tag/kueberall":
        e, f = kurier_ueberall_loeschen(d.get("k", ""), d.get("name", ""))
        return 200, {"ok": f is None, "fehler": f}
    if weg == "/w/api/tag/kweg":
        return 200, {"ok": kurier_loeschen(d.get("k", ""))}
    if weg == "/w/api/tag/kname":
        with _sperre:
            kk = str(d.get("k", ""))
            n = " ".join(str(d.get("name") or "").split())[:40]
            if len(kk) != 8 or any(c not in "0123456789abcdef" for c in kk):
                return 200, {"ok": False}
            namen = W().setdefault("kurier_namen", {})
            if n:
                namen[kk] = n
            else:
                namen.pop(kk, None)
            am = (W().get("anmeldungen") or {}).get(kk)
            if am:
                am["offen"] = not n
            _log("Kurier %s benannt: %s" % (kk, n or "-"))
            _speichern(aenderung=False)
        return 200, {"ok": True}
    if weg == "/w/api/tag/name":
        with _sperre:
            g = W()["geraete"].get(str(d.get("gid", "")))
            n = " ".join(str(d.get("name") or "").split())[:40]
            if not g or not n:
                return 200, {"ok": False}
            g["name"] = n
            _log("Geraet %s umbenannt: %s" % (str(d.get("gid", ""))[:8], n))
            _speichern(aenderung=False)
        return 200, {"ok": True}
    if weg == "/w/api/tag/loeschen":
        if d.get("alle"):
            n = geraete_loeschen(alle=True, bestaetigung=d.get("bestaetigung", ""))
            if n is None:
                return 400, {"ok": False, "fehler": "Zum Löschen aller Handys das Wort LÖSCHEN eintippen."}
            return 200, {"ok": True, "geloescht": n}
        else:
            n = geraete_loeschen([str(d.get("gid", ""))])
        return 200, {"ok": n > 0, "geloescht": n}
    if weg == "/w/api/tag/fahrt_gesehen":
        return 200, {"ok": fahrt_gesehen(str(d.get("was") or "fahrt"))}
    if weg == "/w/api/tag/anm_abw":
        return 200, {"ok": anm_abw_gesehen(d.get("kk", ""))}
    if weg == "/w/api/tag/kausweis":
        return 200, {"ok": kurier_ausweis_entscheiden(d.get("adr", ""), bool(d.get("ja")))}
    if weg == "/w/api/tag/asiegel":
        return 200, {"ok": asiegel(bool(d.get("ja")), str(d.get("fp") or ""))}
    if weg == "/w/api/tag/ksiegel":
        return 200, {"ok": ksiegel(bool(d.get("ja")), str(d.get("fp") or ""))}
    if weg == "/w/api/tag/vorschlag":
        return 200, {"ok": vorschlag(d.get("gid", ""), str(d.get("art", "")), bool(d.get("ja")), str(d.get("h", "")))}
    if weg == "/w/api/tag/sperren":
        return 200, {"ok": sperren(d.get("gid", ""), d.get("an", True))}
    if weg in ("/w/api/tag/testgeraete", "/w/api/tag/reset", "/w/api/tag/zeit"):
        if not TEST:
            return 403, {"ok": False, "fehler": "nur im Testmodus"}
        if weg == "/w/api/tag/testgeraete":
            return 200, {"ok": True, "geraete": testgeraete_dazu(d.get("n", 10))}
        if weg == "/w/api/tag/reset":
            zuruecksetzen()
            return 200, {"ok": True}
        zeit_setzen(d.get("offset_tage", 0))
        return 200, {"ok": True, "tag": heute()}
    return None
