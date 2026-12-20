"""Check the OFFK3Y seal yourself / Das OFFK3Y-Siegel selbst pruefen.

    python siegel_pruefen.py                 # checks kurier/web in this repository
    python siegel_pruefen.py <folder>        # checks any folder that holds a siegel.txt (e.g. a copy of offk3y.github.io/app)

What it does:
 1. Reads siegel.txt: "OFFK3Y-SIEGEL 2", the signature line, then "v <release>" and one "sha256 path" line per file.
 2. Verifies the ECDSA P-256 signature of the OFFK3Y offline server over "OKKS2|" + sha256(list) + "|" + release,
    with the public key below (the same key is built into the courier: kurier/web/sw.js WS_FEST, kurier-android SiegelKern.java).
 3. Prints the check number ("Pruefnummer") = first 16 hex digits of sha256("OKKS2|" + sha256(list) + "|" + release).
    The offline server shows exactly this number before it signs, and the courier shows it under Menu -> Info -> "Echtheit pruefen".
 4. Recomputes the SHA-256 of every listed file in the folder and compares.

Needs Python 3.8+ and the widely used "cryptography" package (pip install cryptography) for step 2.
"""
import base64
import hashlib
import os
import sys

WERKSTATT_SIEGEL = "BMNRDhpmtGuA-IdfqRfDyZlI5jg6M-IUqLnIdpYR-1vE47nr3ROSIXg8IBSTR8Jb0o677lsjIulzV-3cTZjT_vY"

# Not in this repository on purpose (hosting files, the built Android app, the server programme in its signed form with comments).
NICHT_IM_REPO = {"_server/.gitignore", "_server/Procfile", "_server/render.yaml", "_server/onion_tls/server_2.pem"}
SERVER_PY = ("_server/kurier.py", "_server/tagescode.py", "_server/tag_krypto.py", "_server/kommentare.py")


def b64u(s):
    return base64.urlsafe_b64decode(s + "=" * (-len(s) % 4))


def main():
    ordner = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(os.path.abspath(__file__)), "kurier", "web")
    roh = open(os.path.join(ordner, "siegel.txt"), "rb").read()
    n1 = roh.index(b"\n")
    n2 = roh.index(b"\n", n1 + 1)
    if roh[:n1] != b"OFFK3Y-SIEGEL 2" or roh[n1 + 1:n1 + 5] != b"sig ":
        sys.exit("siegel.txt: wrong header")
    sig = b64u(roh[n1 + 5:n2].decode("ascii"))
    inhalt = roh[n2 + 1:]
    zeilen = inhalt.decode("utf-8").split("\n")
    if not zeilen[0].startswith("v v"):
        sys.exit("siegel.txt: no release line")
    fassung = zeilen[0][2:]
    d = hashlib.sha256(inhalt).hexdigest()
    nachricht = ("OKKS2|" + d + "|" + fassung).encode()
    pruefnummer = hashlib.sha256(nachricht).hexdigest()[:16].upper()
    print("Release / Fassung:      ", fassung)
    print("Check number / Pruefnr.:", " ".join(pruefnummer[i:i + 4] for i in range(0, 16, 4)))

    try:
        from cryptography.exceptions import InvalidSignature
        from cryptography.hazmat.primitives import hashes
        from cryptography.hazmat.primitives.asymmetric import ec
        from cryptography.hazmat.primitives.asymmetric.utils import encode_dss_signature
        pub = ec.EllipticCurvePublicKey.from_encoded_point(ec.SECP256R1(), b64u(WERKSTATT_SIEGEL))
        der = encode_dss_signature(int.from_bytes(sig[:32], "big"), int.from_bytes(sig[32:], "big"))
        try:
            pub.verify(der, nachricht, ec.ECDSA(hashes.SHA256()))
            print("Signature / Unterschrift: OK (OFFK3Y offline server)")
        except InvalidSignature:
            sys.exit("Signature / Unterschrift: WRONG - do not trust this folder")
    except ImportError:
        print("Signature / Unterschrift: not checked - please run: pip install cryptography")

    gleich, anders, fehlt, nicht = 0, [], [], []
    for z in zeilen[1:]:
        if len(z) < 66 or z[64] != " ":
            continue
        soll, pfad = z[:64], z[65:]
        p = os.path.join(ordner, pfad)
        if not os.path.exists(p):
            (nicht if pfad in NICHT_IM_REPO or pfad.endswith(".apk") else fehlt).append(pfad)
            continue
        if hashlib.sha256(open(p, "rb").read()).hexdigest() == soll:
            gleich += 1
        else:
            anders.append(pfad)
    server = [x for x in anders if x in SERVER_PY]
    anders = [x for x in anders if x not in SERVER_PY]
    print("Files identical / Dateien gleich:", gleich)
    for x in anders:
        print("DIFFERENT / ANDERS:", x)
    for x in fehlt:
        print("MISSING / FEHLT:", x)
    if server:
        print("Server programme (%d files): signed with comments, published here without - compare the logic in kurier/*.py" % len(server))
    if nicht:
        print("Not in the repository on purpose (hosting files, Android app):", len(nicht))
    if anders or fehlt:
        sys.exit(1)
    print("RESULT / ERGEBNIS: every courier file matches the offline signature.")


if __name__ == "__main__":
    main()
