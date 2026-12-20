import argparse, gzip, hashlib, http.client, json, os, secrets, socket, ssl, sys, time
from urllib.parse import urlsplit

HIER = os.path.dirname(os.path.abspath(__file__))
LOG = os.path.join(HIER, "waechter.log")
STAND = os.path.join(HIER, "waechter_stand.json")
KOPF = "OFFK3Y-SIEGEL 2"
WS_FEST = "BMNRDhpmtGuA-IdfqRfDyZlI5jg6M-IUqLnIdpYR-1vE47nr3ROSIXg8IBSTR8Jb0o677lsjIulzV-3cTZjT_vY"
UA = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.6 Mobile/15E148 Safari/604.1"
NOCHMAL_S = 300
ALARM_ABSTAND_S = 6 * 3600
VOLL_ABSTAND_S = 24 * 3600

P = 0xffffffff00000001000000000000000000000000ffffffffffffffffffffffff
A = P - 3
B = 0x5ac635d8aa3a93e7b3ebbd55769886bc651d06b0cc53b0f63bce3c3e27d2604b
N = 0xffffffff00000000ffffffffffffffffbce6faada7179e84f3b9cac2fc632551
G = (0x6b17d1f2e12c4247f8bce6e563a440f277037d812deb33a0f4a13945d898c296,
     0x4fe342e2fe1a7f9b8ee7eb4a7c0f9e162bce33576b315ececbb6406837bf51f5)
UNENDLICH = (1, 1, 0)


def _dbl(p):
    x, y, z = p
    if z == 0 or y == 0:
        return UNENDLICH
    zz = z * z % P
    s = 4 * x * y * y % P
    m = 3 * (x - zz) * (x + zz) % P
    x3 = (m * m - 2 * s) % P
    return x3, (m * (s - x3) - 8 * pow(y, 4, P)) % P, 2 * y * z % P


def _add(p, q):
    x1, y1, z1 = p
    x2, y2, z2 = q
    if z1 == 0:
        return q
    if z2 == 0:
        return p
    z1z1, z2z2 = z1 * z1 % P, z2 * z2 % P
    u1, u2 = x1 * z2z2 % P, x2 * z1z1 % P
    s1, s2 = y1 * z2 * z2z2 % P, y2 * z1 * z1z1 % P
    if u1 == u2:
        return _dbl(p) if s1 == s2 else UNENDLICH
    h, r = (u2 - u1) % P, (s2 - s1) % P
    hh = h * h % P
    hhh = h * hh % P
    v = u1 * hh % P
    x3 = (r * r - hhh - 2 * v) % P
    return x3, (r * (v - x3) - s1 * hhh) % P, z1 * z2 * h % P


def _affin(p):
    x, y, z = p
    if z == 0:
        return None
    zi = pow(z, -1, P)
    zi2 = zi * zi % P
    return x * zi2 % P, y * zi2 * zi % P


def _mal(k, pt):
    k %= N
    if k == 0:
        return None
    tab = [UNENDLICH, (pt[0], pt[1], 1)]
    for i in range(2, 16):
        tab.append(_add(tab[i - 1], tab[1]))
    r = UNENDLICH
    for s in range(((k.bit_length() + 3) // 4 - 1) * 4, -1, -4):
        for _ in range(4):
            r = _dbl(r)
        w = (k >> s) & 15
        if w:
            r = _add(r, tab[w])
    return _affin(r)


def ecdsa_pruefen(pub65, nachricht, sig64):
    if len(pub65) != 65 or pub65[0] != 4 or len(sig64) != 64:
        return False
    q = (int.from_bytes(pub65[1:33], "big"), int.from_bytes(pub65[33:], "big"))
    if not (0 <= q[0] < P and 0 <= q[1] < P and (q[1] * q[1] - (q[0] ** 3 + A * q[0] + B)) % P == 0):
        return False
    r, s = int.from_bytes(sig64[:32], "big"), int.from_bytes(sig64[32:], "big")
    if not (0 < r < N and 0 < s < N):
        return False
    h = int.from_bytes(hashlib.sha256(nachricht).digest(), "big")
    w = pow(s, -1, N)
    p1, p2 = _mal(h * w % N, G), _mal(r * w % N, q)
    pt = _affin(_add((p1[0], p1[1], 1) if p1 else UNENDLICH, (p2[0], p2[1], 1) if p2 else UNENDLICH))
    return pt is not None and pt[0] % N == r


def von_b64u(s):
    import base64
    return base64.urlsafe_b64decode(s + "=" * (-len(s) % 4))


class NetzFehler(Exception):
    pass


def _genau(s, n):
    b = b""
    while len(b) < n:
        t = s.recv(n - len(b))
        if not t:
            raise OSError("SOCKS: Verbindung zu")
        b += t
    return b


def socks_verbinden(host, port, proxy, frist):
    s = socket.create_connection(proxy, timeout=frist)
    s.sendall(b"\x05\x01\x00")
    if _genau(s, 2) != b"\x05\x00":
        raise OSError("SOCKS: Anmeldung abgelehnt")
    h = host.encode("idna")
    s.sendall(b"\x05\x01\x00\x03" + bytes([len(h)]) + h + port.to_bytes(2, "big"))
    a = _genau(s, 4)
    if a[1] != 0:
        raise OSError("SOCKS: Verbindung abgelehnt (%d)" % a[1])
    _genau(s, {1: 4, 4: 16}.get(a[3], 0) or _genau(s, 1)[0])
    _genau(s, 2)
    return s


def _onion_kontext():
    k = ssl.create_default_context()
    k.check_hostname = False
    k.verify_mode = ssl.CERT_NONE
    return k


class Verbindung(http.client.HTTPSConnection):
    def __init__(self, host, socks, frist=90):
        onion = host.endswith(".onion")
        super().__init__(host, 443, timeout=frist, context=_onion_kontext() if onion else ssl.create_default_context())
        self.socks, self.frist = socks, frist
        if onion and not socks:
            raise NetzFehler("Onion nur ueber Tor erreichbar")

    def connect(self):
        if not self.socks:
            return super().connect()
        roh = socks_verbinden(self.host, self.port, self.socks, self.frist)
        self.sock = self._context.wrap_socket(roh, server_hostname=self.host)


class Holer:

    def __init__(self, host, socks):
        self.host, self.socks, self.c, self.bytes, self.anfragen = host, socks, None, 0, 0

    def hole(self, pfad, etag=None, methode="GET", koerper=None, kopf=None):
        k = {"User-Agent": UA, "Accept-Encoding": "gzip", "Cache-Control": "no-cache"}
        if etag:
            k["If-None-Match"] = etag
        k.update(kopf or {})
        for versuch in range(2):
            try:
                if self.c is None:
                    self.c = Verbindung(self.host, self.socks)
                self.c.request(methode, pfad, body=koerper, headers=k)
                r = self.c.getresponse()
                daten = r.read()
                self.anfragen += 1
                self.bytes += len(daten) + 600 + len(pfad)
                if r.getheader("Content-Encoding", "").lower() == "gzip":
                    daten = gzip.decompress(daten)
                return r.status, r.getheader("ETag"), daten
            except (OSError, http.client.HTTPException) as x:
                try:
                    self.c.close()
                except Exception:
                    pass
                self.c = None
                if versuch:
                    raise NetzFehler("%s: %s" % (pfad.split("?")[0], x))

    def zu(self):
        if self.c is not None:
            self.c.close()



def log(text):
    zeile = time.strftime("%Y-%m-%d %H:%M:%S") + "  " + text
    print(zeile, flush=True)
    try:
        if os.path.exists(LOG) and os.path.getsize(LOG) > 2_000_000:
            with open(LOG, "rb") as f:
                rest = f.read()[-1_000_000:]
            with open(LOG, "wb") as f:
                f.write(rest)
        with open(LOG, "a", encoding="utf-8") as f:
            f.write(zeile + "\n")
    except OSError:
        pass


def stand_lesen():
    try:
        with open(STAND, encoding="utf-8") as f:
            return json.load(f)
    except (OSError, ValueError):
        return {}


def stand_schreiben(st):
    tmp = STAND + ".neu"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(st, f)
    os.replace(tmp, STAND)


def zufall():
    return "?x=" + secrets.token_hex(6)



SERVER_IP = "62.83.160.14"
SERVER_NAMEN = ("offk3y.de", "www.offk3y.de")
KURIER_ONION = "offk3sj2hhi7ptdfjopncmmatq25hz7oh7rao2xberbdydxerjt3bvqd.onion"
AUSWEIS_STELLE = "Let's Encrypt"
AUSWEIS_REST_TAGE = 10
PORTS_ABSTAND_S = 6 * 3600
PORTS_ZU = (21, 22, 23, 25, 53, 110, 111, 135, 139, 143, 445, 465, 587, 993, 995, 1433, 2019, 2375, 3000, 3306, 3389,
            5000, 5432, 5900, 6379, 8000, 8080, 8090, 8091, 8092, 8443, 8888, 9000, 9001, 9050, 9051, 9090, 11211, 27017)


def tor_aufloesen(name, socks, frist=60):

    s = socket.create_connection(socks, timeout=frist)
    try:
        s.sendall(b"\x05\x01\x00")
        if _genau(s, 2) != b"\x05\x00":
            raise OSError("SOCKS: Anmeldung abgelehnt")
        h = name.encode("idna")
        s.sendall(b"\x05\xf0\x00\x03" + bytes([len(h)]) + h + b"\x00\x00")
        a = _genau(s, 4)
        if a[1] != 0:
            raise OSError("RESOLVE abgelehnt (%d)" % a[1])
        if a[3] != 1:
            raise OSError("RESOLVE: keine IPv4-Antwort")
        return socket.inet_ntoa(_genau(s, 4))
    finally:
        s.close()


def adresse_und_ausweis(socks):

    probleme = []
    for name in SERVER_NAMEN:
        try:
            ip = tor_aufloesen(name, socks)
        except OSError as x:
            log("Adresse %s nicht pruefbar (kein Alarm): %s" % (name, x))
            continue
        if ip != SERVER_IP:
            probleme.append("Adresse %s zeigt auf %s statt %s" % (name, ip, SERVER_IP))
    try:
        roh = socks_verbinden(SERVER_NAMEN[0], 443, socks, 90)
        with ssl.create_default_context().wrap_socket(roh, server_hostname=SERVER_NAMEN[0]) as t:
            z = t.getpeercert()
        stelle = " ".join(v for teil in z.get("issuer", ()) for k, v in teil if k == "organizationName")
        if AUSWEIS_STELLE not in stelle:
            probleme.append("Zertifikat von %s statt %s" % (stelle or "?", AUSWEIS_STELLE))
        rest = (ssl.cert_time_to_seconds(z["notAfter"]) - time.time()) / 86400
        if rest < AUSWEIS_REST_TAGE:
            probleme.append("Zertifikat laeuft in %.1f Tagen ab (Erneuerung klemmt)" % rest)
    except ssl.SSLError as x:
        probleme.append("Zertifikat ungueltig: %s" % str(x)[:80])
    except OSError as x:
        log("Zertifikat nicht pruefbar (kein Alarm): %s" % x)
    return probleme


def offene_tueren():

    import concurrent.futures as cf

    def offen(p):
        try:
            socket.create_connection((SERVER_IP, p), timeout=4).close()
            return True
        except OSError:
            return False
    with cf.ThreadPoolExecutor(16) as ex:
        web = list(ex.map(offen, (80, 443)))
        zu = dict(zip(PORTS_ZU, ex.map(offen, PORTS_ZU)))
    if not any(web):
        log("Server %s: 80/443 nicht erreichbar - Tuer-Pruefung ohne Urteil" % SERVER_IP)
        return None
    return [p for p, o in zu.items() if o]


def runde(holer, basis, st, server=None, onion=None, socks=None):

    probleme = []
    voll = time.time() - st.get("voll_t", 0) > VOLL_ABSTAND_S
    merk = {} if voll else st.get("dateien", {})


    code, _etag, text = holer.hole(basis + "siegel.txt" + zufall())
    if code >= 500:
        raise NetzFehler("siegel.txt: Antwort %d" % code)
    if code != 200:
        return ["siegel.txt: Antwort %d" % code]
    try:
        kopf, sigzeile, inhalt = text.split(b"\n", 2)
        fassung = inhalt.split(b"\n", 1)[0].decode()[2:]
        ok = kopf.decode() == KOPF and sigzeile.startswith(b"sig ") and fassung.startswith("v") and fassung[1:].isdigit()
        ok = ok and ecdsa_pruefen(von_b64u(WS_FEST), ("OKKS2|" + hashlib.sha256(inhalt).hexdigest() + "|" + fassung).encode(),
                                  von_b64u(sigzeile[4:].decode()))
    except Exception:
        ok, fassung = False, ""
    if not ok:
        return ["siegel.txt: Unterschrift falsch"]
    vnr = int(fassung[1:])
    if vnr < int(st.get("hoechste_v", 0)):
        return ["siegel.txt: aeltere Fassung %s (schon gesehen: v%s)" % (fassung, st.get("hoechste_v"))]
    if vnr > int(st.get("hoechste_v", 0)):
        log("neue Fassung im Code-Haus: %s" % fassung)
        st["hoechste_v"] = vnr
    liste, hp = {}, {}
    for z in inhalt.decode("utf-8").split("\n")[1:]:
        if z:
            soll, pfad = z.split(" ", 1)
            if pfad.startswith("_server/"):
                continue
            (hp if pfad.startswith("homepage/") else liste)[pfad] = soll
    for muss in ("sw.js", "index.html"):
        if muss not in liste:
            probleme.append("siegel.txt ohne " + muss)
    if "index.html" in liste:
        liste[""] = liste["index.html"]


    neu_merk = {}
    for pfad, soll in sorted(liste.items()):
        alt = merk.get(pfad)
        etag = alt[0] if alt and alt[1] == soll and alt[0] else None
        code, et, daten = holer.hole(basis + pfad + zufall(), etag)
        name = pfad or "./"
        if code == 304 and etag:
            neu_merk[pfad] = alt
            continue
        if code >= 500:
            raise NetzFehler("%s: Antwort %d" % (name, code))
        if code != 200:
            probleme.append("%s: Antwort %d" % (name, code))
            continue
        ist = hashlib.sha256(daten).hexdigest()
        if ist != soll:
            probleme.append("%s: Pruefsumme falsch" % name)
            continue
        neu_merk[pfad] = [et or "", ist]


    if server is not None:
        ziele = [("/" + p, p, s) for p, s in liste.items() if p.startswith("lib/")] + [("/" + p, p, s) for p, s in hp.items()]
        ziele = [z for z in ziele if "codec2026" not in z[1]]
        for kurz, voll in (("/", "homepage/index.html"), ("/technik", "homepage/technik.html")):
            if voll in hp:
                ziele.append((kurz, voll, hp[voll]))
        for weg, pfad, soll in sorted(ziele):
            if weg.startswith("/app/") or weg == "/app":
                continue
            schl = "srv:" + weg
            alt = merk.get(schl)
            etag = alt[0] if alt and alt[1] == soll and alt[0] else None
            code, et, daten = server.hole(weg + zufall(), etag)
            if code == 304 and etag:
                neu_merk[schl] = alt
                continue
            if code >= 500:
                raise NetzFehler("offk3y.de%s: Antwort %d" % (weg, code))
            if code != 200:
                probleme.append("offk3y.de%s: Antwort %d" % (weg, code))
                continue
            ist = hashlib.sha256(daten).hexdigest()
            if ist != soll:
                probleme.append("offk3y.de%s: Pruefsumme falsch" % weg)
                continue
            neu_merk[schl] = [et or "", ist]


    if onion is not None:
        try:
            for pfad, soll in sorted(liste.items()):
                schl = "oni:" + pfad
                alt = merk.get(schl)
                etag = alt[0] if alt and alt[1] == soll and alt[0] else None
                code, et, daten = onion.hole("/app/" + pfad + zufall(), etag)
                name = "Onion /app/" + (pfad or "")
                if code == 304 and etag:
                    neu_merk[schl] = alt
                    continue
                if code >= 500:
                    raise NetzFehler("%s: Antwort %d" % (name, code))
                if code != 200:
                    probleme.append("%s: Antwort %d" % (name, code))
                    continue
                ist = hashlib.sha256(daten).hexdigest()
                if ist != soll:
                    probleme.append("%s: Pruefsumme falsch" % name)
                    continue
                neu_merk[schl] = [et or "", ist]
        except NetzFehler as x:
            log("Kurier-Onion nicht erreichbar (kein Alarm): %s" % x)
            for k, v in merk.items():
                if k.startswith("oni:"):
                    neu_merk.setdefault(k, v)
    if socks is not None:
        probleme += adresse_und_ausweis(socks)
    if time.time() - float(st.get("ports_t", 0)) > PORTS_ABSTAND_S:
        offen = offene_tueren()
        if offen:
            probleme.append("Server %s: unerwartet offene Ports %s" % (SERVER_IP, ",".join(map(str, offen))))
        elif offen is not None:
            st["ports_t"] = time.time()
    if not probleme:
        st["dateien"] = neu_merk
        if voll:
            st["voll_t"] = time.time()
    return probleme




ALARM_TOKEN = os.path.join(os.path.dirname(os.path.abspath(__file__)), "alarm_token.txt")
def alarm_token():
    try:
        with open(ALARM_TOKEN, encoding="utf-8") as f:
            return f.read().strip()
    except OSError:
        return ""


def alarm(server, socks, grund):
    u = urlsplit(server)
    h = Holer(u.hostname, socks)
    try:
        code, _e, daten = h.hole("/api/tag/codehaus_alarm", methode="POST", koerper=json.dumps({"grund": grund, "t": alarm_token()}).encode(),
                                 kopf={"Content-Type": "application/json"})
        return code == 200 and json.loads(daten.decode("utf-8") or "{}").get("ok") is True
    except (NetzFehler, ValueError):
        return False
    finally:
        h.zu()


def main():
    a = argparse.ArgumentParser(description="Waechter des OFFK3Y-Code-Haus")
    a.add_argument("--haus", default="https://offk3y.github.io/app/")
    a.add_argument("--server", default="https://offk3y.de")
    a.add_argument("--minuten", type=float, default=30)
    a.add_argument("--tor", action="store_true", help="ueber Tor (SOCKS5 127.0.0.1:9050)")
    a.add_argument("--socks", default="", help="eigener SOCKS5-Eingang host:port (schaltet Tor ein)")
    a.add_argument("--einmal", action="store_true")
    o = a.parse_args()
    socks = None
    if o.tor or o.socks:
        sh, _, sp = (o.socks or "127.0.0.1:9050").rpartition(":")
        socks = (sh, int(sp))
    u = urlsplit(o.haus if o.haus.endswith("/") else o.haus + "/")
    if u.scheme != "https":
        sys.exit("--haus muss mit https:// beginnen")
    log("Waechter startet: %s (alle %g Min.%s)" % (o.haus, o.minuten, ", ueber Tor" if socks else ""))
    while True:
        st = stand_lesen()
        holer = Holer(u.hostname, socks)
        sholer = Holer(urlsplit(o.server).hostname, socks)
        oholer = Holer(KURIER_ONION, socks) if socks else None
        t0 = time.time()
        try:
            probleme = runde(holer, u.path, st, sholer, oholer, socks)
            erreichbar = True
        except NetzFehler as x:
            probleme, erreichbar = [], False
            log("Code-Haus nicht erreichbar (kein Alarm): %s" % x)
        finally:
            holer.zu()
            sholer.zu()
            if oholer is not None:
                oholer.zu()
        warte = o.minuten * 60
        if erreichbar:
            log("Runde: %d Anfragen, ca. %.0f KB, %.0f s - %s" % (holer.anfragen, holer.bytes / 1024, time.time() - t0,
                                                                "ALLES GLEICH" if not probleme else "ABWEICHUNG: " + "; ".join(probleme[:5])))
            if probleme:
                st["schlecht"] = int(st.get("schlecht", 0)) + 1
                if st["schlecht"] >= 2:
                    if time.time() - float(st.get("alarm_t", 0)) > ALARM_ABSTAND_S:
                        grund = probleme[0] + (" (+%d weitere)" % (len(probleme) - 1) if len(probleme) > 1 else "")
                        if alarm(o.server, socks, grund[:150]):
                            st["alarm_t"] = time.time()
                            log("ALARM an den Server geschickt: " + grund)
                        else:
                            log("ALARM konnte NICHT gesendet werden (Server nicht erreichbar) - naechste Runde nochmal")
                else:
                    warte = min(warte, NOCHMAL_S)
            else:
                if st.get("schlecht"):
                    log("wieder alles gleich")
                st["schlecht"], st["alarm_t"] = 0, 0
        stand_schreiben(st)
        if o.einmal:
            sys.exit(2 if not erreichbar else (1 if probleme else 0))
        time.sleep(warte)


if __name__ == "__main__":
    main()
