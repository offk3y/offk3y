#!/usr/bin/env python3
import http.client, http.server, json, os, socket, socketserver

HIER = os.path.dirname(os.path.abspath(__file__))
SEITE = os.path.join(HIER, "seite")
ONION = "offk3sj2hhi7ptdfjopncmmatq25hz7oh7rao2xberbdydxerjt3bvqd.onion"
TOR = ("127.0.0.1", 9050)
PORT = 8090
MAX_PAKET = 8 * 1024 * 1024
TYPEN = {".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8"}
CSP = ("default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; "
       "media-src 'self' blob: mediastream:; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'")


def _genau(s, n):
    b = b""
    while len(b) < n:
        t = s.recv(n - len(b))
        if not t:
            raise OSError("SOCKS: Verbindung zu")
        b += t
    return b


def tor_verbinden(host, port, frist):
    s = socket.create_connection(TOR, timeout=frist)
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


class TorVerbindung(http.client.HTTPConnection):
    def __init__(self, host, frist=90):
        super().__init__(host, 80, timeout=frist)
        self.frist = frist

    def connect(self):
        self.sock = tor_verbinden(self.host, self.port, self.frist)


class Bruecke(http.server.BaseHTTPRequestHandler):
    server_version = "Bruecke"
    sys_version = ""

    def log_message(self, *a):
        pass

    def _senden(self, code, typ, daten):
        self.send_response(code)
        self.send_header("Content-Type", typ)
        self.send_header("Content-Length", str(len(daten)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Security-Policy", CSP)
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Referrer-Policy", "no-referrer")
        self.end_headers()
        self.wfile.write(daten)

    def _weiter(self, methode, weg, koerper=None):
        try:
            v = TorVerbindung(ONION)
            v.request(methode, weg, body=koerper, headers={"Content-Type": "application/json", "User-Agent": "OFFK3Y-Bruecke"})
            a = v.getresponse()
            roh, code = a.read(1024 * 1024 + 1), a.status
            v.close()
        except Exception:
            return self._senden(502, "application/json", b'{"ok": false, "fehler": "Kurier-Server nicht erreichbar"}')
        try:
            json.loads(roh)
        except Exception:
            return self._senden(502, "application/json", b'{"ok": false, "fehler": "Antwort vom Server unbrauchbar"}')
        self._senden(code, "application/json", roh)

    def do_GET(self):
        weg = self.path.split("?")[0]
        if weg == "/api/tag/rueck":
            return self._weiter("GET", weg)
        if weg in ("/", "/bruecke", "/bruecke/"):
            weg = "/bruecke/index.html"
        datei = os.path.normpath(os.path.join(SEITE, weg.lstrip("/")))
        ext = os.path.splitext(datei)[1]
        if not datei.startswith(SEITE + os.sep) or ext not in TYPEN or not os.path.isfile(datei):
            return self._senden(404, "text/plain", b"nicht da")
        with open(datei, "rb") as f:
            self._senden(200, TYPEN[ext], f.read())

    def do_POST(self):
        if self.path.split("?")[0] != "/api/tag/paket":
            return self._senden(404, "text/plain", b"nicht da")
        n = int(self.headers.get("Content-Length") or 0)
        if n <= 0 or n > MAX_PAKET:
            return self._senden(413, "application/json", b'{"ok": false, "fehler": "Paket zu gross"}')
        self._weiter("POST", "/api/tag/paket", self.rfile.read(n))


class Leiser(socketserver.ThreadingMixIn, http.server.HTTPServer):
    daemon_threads = True
    allow_reuse_address = True


if __name__ == "__main__":
    Leiser(("127.0.0.1", PORT), Bruecke).serve_forever()
