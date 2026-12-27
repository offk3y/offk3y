import json
import re
import sys
import zlib

RUECK_MAX = 4 * 1024 * 1024
EV_MAX = 20000
TIEFE_MAX = 6
ZAHL_MAX = 10000000

HEX = re.compile(r"[0-9a-f]*\Z")
B64U = re.compile(r"[A-Za-z0-9_-]*\Z")
DRUCKBAR = re.compile(r"[^\x00-\x1f\x7f]*\Z")


FALSCH = object()


def zahl(lo=0, hi=ZAHL_MAX):
    def p(x):
        return x if type(x) is int and lo <= x <= hi else FALSCH
    return p


def hexa(n=None, hoechstens=None, vielfaches=None):
    def p(x):
        if type(x) is not str or not HEX.match(x):
            return FALSCH
        if n is not None and len(x) != n:
            return FALSCH
        if hoechstens is not None and len(x) > hoechstens:
            return FALSCH
        if vielfaches and len(x) % vielfaches:
            return FALSCH
        return x
    return p


def b64(hoechstens):
    def p(x):
        return x if type(x) is str and len(x) <= hoechstens and B64U.match(x) else FALSCH
    return p


def muster(rx, hoechstens):
    r = re.compile(rx)
    def p(x):
        return x if type(x) is str and len(x) <= hoechstens and r.fullmatch(x) else FALSCH
    return p


def text(hoechstens):
    def p(x):
        return x if type(x) is str and len(x) <= hoechstens and DRUCKBAR.match(x) else FALSCH
    return p


def wahl(*erlaubt):
    def p(x):
        return x if type(x) is str and x in erlaubt else FALSCH
    return p


def oder(*pruefer):
    def p(x):
        for q in pruefer:
            v = q(x)
            if v is not FALSCH:
                return v
        return FALSCH
    return p


def leer_erlaubt(x):
    return None if x is None else FALSCH


def adr_liste(x):
    if type(x) is not list or len(x) > 65535:
        return FALSCH
    for a in x:
        if type(a) is not str or len(a) != 32 or not HEX.match(a):
            return FALSCH
    return list(x)


KS_LISTE = muster(r"v v[0-9]{6,18}\n(?:[0-9a-f]{64} [A-Za-z0-9_./-]{1,120}\n){1,2000}", 60000)
SIG = muster(r"[A-Za-z0-9_=+/-]{0,120}", 120)
TAG = zahl(0, 200000)
GID = hexa(16)
ADR = hexa(32)

BERICHT = {
    "v": muster(r"v[0-9]{6,18}", 20),
    "d": hexa(64),
    "konf": text(300),
    "konf_alt": zahl(0, 100000000),
    "abw_n": zahl(0, 10 ** 12),
    "start": zahl(0, 10 ** 11),
    "t": zahl(0, 10 ** 11),
}
ABW_ART = re.compile(r"[a-z0-9 /_*.:-]{1,60}")


def bericht(x):
    if type(x) is not dict or len(x) > 20:
        return FALSCH
    aus = {}
    for k, p in BERICHT.items():
        if k in x:
            v = p(x[k])
            if v is FALSCH:
                return FALSCH
            aus[k] = v
    if "abw" in x:
        L = x["abw"]
        if type(L) is not list or len(L) > 40:
            return FALSCH
        aus["abw"] = []
        for e in L:
            if type(e) is not list or len(e) != 2 or type(e[0]) is not str or not ABW_ART.fullmatch(e[0]) \
                    or type(e[1]) is not int or not 0 <= e[1] <= 10 ** 12:
                return FALSCH
            aus["abw"].append([e[0], e[1]])
    if not {"v", "d", "konf", "t"} <= set(aus):
        return FALSCH
    return aus


ARTEN = {
    "abg":      ([TAG, hexa(hoechstens=1600000, vielfaches=16)], []),
    "bind":     ([GID, hexa(hoechstens=8), TAG], [b64(400)]),
    "srvadmin": ([GID, TAG], []),
    "ausok":    ([ADR], []),
    "gaus":     ([GID], []),
    "nachr":    ([zahl(), wahl("zugestellt", "kein_kurier", "gelesen"), TAG], []),
    "notaus":   ([GID, zahl(0, 2), TAG], []),
    "ende":     ([GID, zahl()], []),
    "falsch":   ([GID, ADR, oder(muster(r"[0-9 \-]{0,40}", 40), leer_erlaubt), TAG], [wahl("auto")]),
    "problem":  ([ADR, b64(16400), TAG], [zahl()]),
    "nachtrag": ([ADR, b64(16400), TAG], [zahl()]),
    "anm":      ([ADR, b64(16400), TAG], []),
    "aus":      ([ADR, b64(16400), TAG], []),
    "akt":      ([GID, TAG], []),
    "verloren": ([GID, TAG], [b64(4000)]),
    "ksperre":  ([ADR, TAG, text(1000), SIG], []),
    "csperre":  ([GID, TAG, text(1000), SIG], []),
    "kursnap":  ([TAG], []),
    "kurtag":   ([TAG, hexa(hoechstens=16000, vielfaches=8)], []),
    "kurseit":  ([muster(r"(?:[0-9a-f]{8}[0-9]{5}){0,2000}", 26000)], []),
    "aktiv":    ([adr_liste], []),
    "sb":       ([muster(r"kb-[0-9a-f]{16}", 19), hexa(hoechstens=8), TAG], [muster(r"n-[0-9a-f]{32}-[0-9a-f]{64}", 99)]),
    "sbok":     ([muster(r"kb-[0-9a-f]{16}", 19)], []),
    "paket":    ([TAG, zahl()], []),
    "code":     ([hexa(32), GID, TAG], []),
    "auftrag":  ([text(1000), muster(r"[A-Za-z0-9_=+/-]{0,200}", 200)], []),
    "ksa":      ([muster(r"v[0-9]{6,18}", 20), hexa(64), zahl(0, 99999), muster(r"[A-Za-z0-9_./;-]{0,500}", 500)], [KS_LISTE]),
    "asa":      ([muster(r"[A-Z0-9-]{2,16}", 16), hexa(64)], []),
    "fahrt":    ([TAG, bericht], []),
    "whs":      ([wahl("KAUS", "KSIG", "KWEG", "KZU1", "TDVA", "GAUS"), b64(40000)], []),
    "whl":      ([GID, zahl(0, 9999), zahl(), TAG, TAG], []),
    "whc":      ([hexa(32), zahl(1, 60)], []),
    "whok":     ([muster(r"w[0-9a-f]{16}", 17), zahl()], []),
    "klog":     ([TAG, zahl(0, 1), zahl(0, 10 ** 7)], []),
}


def eintrag(ev):
    if type(ev) is not list or not ev or type(ev[0]) is not str or ev[0] not in ARTEN:
        return FALSCH
    pflicht, frei = ARTEN[ev[0]]
    felder = ev[1:]
    if not len(pflicht) <= len(felder) <= len(pflicht) + len(frei):
        return FALSCH
    aus = [ev[0]]
    for p, x in zip(pflicht + frei, felder):
        v = p(x)
        if v is FALSCH:
            return FALSCH
        aus.append(v)
    return aus


def tiefe_ok(x, t=0):
    if t > TIEFE_MAX:
        return False
    if type(x) is list:
        return all(tiefe_ok(y, t + 1) for y in x)
    if type(x) is dict:
        return all(type(k) is str and tiefe_ok(v, t + 1) for k, v in x.items())
    return type(x) in (str, int, float, bool) or x is None


def pruefen(gepackt):
    if len(gepackt) > RUECK_MAX:
        return {"ok": False, "fehler": "zu gross"}
    d = zlib.decompressobj()
    klar = d.decompress(gepackt, RUECK_MAX)
    if d.unconsumed_tail or not d.eof:
        return {"ok": False, "fehler": "zu gross oder unvollstaendig"}
    try:
        inhalt = json.loads(klar.decode("utf-8"))
    except (ValueError, RecursionError):
        return {"ok": False, "fehler": "kein lesbarer Inhalt"}
    if type(inhalt) is not dict or type(inhalt.get("ev", [])) is not list or not tiefe_ok(inhalt):
        return {"ok": False, "fehler": "Aufbau falsch"}
    t = inhalt.get("t", 0)
    t = t if type(t) is int and 0 <= t < 10 ** 11 else 0
    roh, weg, ev = inhalt.get("ev", []), {}, []
    if len(roh) > EV_MAX:
        weg["zuviel"] = len(roh) - EV_MAX
    for e in roh[:EV_MAX]:
        s = eintrag(e)
        if s is FALSCH:
            weg["fremd"] = weg.get("fremd", 0) + 1
        else:
            ev.append(s)
    return {"ok": True, "ev": ev, "t": t, "weg": weg}


def main():
    gepackt = sys.stdin.buffer.read(RUECK_MAX + 1)
    try:
        erg = pruefen(gepackt)
    except Exception as e:
        erg = {"ok": False, "fehler": "Schleuse: " + type(e).__name__}
    sys.stdout.write(json.dumps(erg, separators=(",", ":")))


if __name__ == "__main__":
    main()
