"""Test suite for OFFK3Y's own crypto file tag_krypto.py (offline server + online server copy).

    pip install cryptography
    python tests/krypto_pruefen.py            # both copies, 1000 rounds each
    python tests/krypto_pruefen.py 5000       # more rounds

Why: tag_krypto.py implements P-256 (ECDSA, ECDH) and HKDF in plain Python, because the offline server runs without extra packages.
Message encryption on the phones does NOT use it (that is WebCrypto in the browser / iOS / Android).
This file checks tag_krypto.py three ways:

 1. Wycheproof (Google's collection of known attacks and edge cases): every ECDSA P-256/SHA-256 and ECDH P-256 test vector.
 2. Differential test against OpenSSL (via the "cryptography" package), with random keys and messages:
    public keys, our signature -> OpenSSL verifies, OpenSSL signature -> we verify, ECDH both ways, HKDF, rejected tampering.
 3. Our own constructions built from HMAC-SHA256 (day-code envelope TD2, return film BVR1): round trip and tamper detection.
    The signing nonce comes from the operating system (secrets); the test also checks that no nonce repeats.

Exit code 0 = everything passed.
"""
import importlib.util
import json
import os
import secrets
import sys

HIER = os.path.dirname(os.path.abspath(__file__))
WURZEL = os.path.dirname(HIER)
KOPIEN = [("offline server", os.path.join(WURZEL, "offline-server", "tag_krypto.py")),
          ("online server", os.path.join(WURZEL, "kurier", "tag_krypto.py"))]
WY = os.path.join(HIER, "wycheproof")
FEHLER = []


def laden(pfad):
    spec = importlib.util.spec_from_file_location("tag_krypto_%d" % len(FEHLER) + os.path.basename(os.path.dirname(pfad)).replace("-", "_"), pfad)
    m = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(m)
    return m


def melde(name, gut, schlecht, beispiele=()):
    print("  %-58s %6d passed  %d failed" % (name, gut, schlecht))
    for b in list(beispiele)[:5]:
        print("      ", b)
    if schlecht:
        FEHLER.append(name)


def wycheproof(K):
    j = json.load(open(os.path.join(WY, "ecdsa_secp256r1_sha256_p1363_test.json"), encoding="utf-8"))
    gut = schlecht = 0
    bsp = []
    for g in j["testGroups"]:
        pub = bytes.fromhex(g["publicKey"]["uncompressed"])
        for t in g["tests"]:
            try:
                erg = K.ecdsa_pruefen(pub, bytes.fromhex(t["msg"]), bytes.fromhex(t["sig"]))
            except Exception:
                erg = False
            if t["result"] == "acceptable" or (t["result"] == "valid") == erg:
                gut += 1
            else:
                schlecht += 1
                bsp.append((t["tcId"], t["result"], erg, t.get("comment")))
    melde("Wycheproof ECDSA P-256/SHA-256 (%d vectors)" % j["numberOfTests"], gut, schlecht, bsp)

    j = json.load(open(os.path.join(WY, "ecdh_secp256r1_ecpoint_test.json"), encoding="utf-8"))
    gut = schlecht = 0
    bsp = []
    for g in j["testGroups"]:
        for t in g["tests"]:
            try:
                z = K.ecdh(int(t["private"], 16), bytes.fromhex(t["public"])).hex()
            except Exception:
                z = None
            ok = (z == t["shared"]) if t["result"] == "valid" else (z is None) if t["result"] == "invalid" else (z is None or z == t["shared"])
            if ok:
                gut += 1
            else:
                schlecht += 1
                bsp.append((t["tcId"], t["result"], z, t.get("comment")))
    melde("Wycheproof ECDH P-256 (%d vectors)" % j["numberOfTests"], gut, schlecht, bsp)


def gegenprobe(K, runden):
    from cryptography.exceptions import InvalidSignature
    from cryptography.hazmat.primitives import hashes, serialization
    from cryptography.hazmat.primitives.asymmetric import ec
    from cryptography.hazmat.primitives.asymmetric.utils import decode_dss_signature, encode_dss_signature
    from cryptography.hazmat.primitives.kdf.hkdf import HKDF

    def ossl_pub(roh):
        return ec.EllipticCurvePublicKey.from_encoded_point(ec.SECP256R1(), roh)

    def roh(pub):
        return pub.public_bytes(serialization.Encoding.X962, serialization.PublicFormat.UncompressedPoint)

    zaehler = {"public key = OpenSSL": [0, 0], "our signature, OpenSSL verifies": [0, 0], "OpenSSL signature, we verify": [0, 0],
               "tampered signature rejected": [0, 0], "ECDH = OpenSSL (both directions)": [0, 0], "HKDF-SHA256 = OpenSSL": [0, 0],
               "no repeated signing nonce": [0, 0]}

    def z(name, ok):
        zaehler[name][0 if ok else 1] += 1

    r_gesehen = set()
    d_fest, pub_fest = K.schluesselpaar()
    for _ in range(runden):
        d, pub = K.schluesselpaar()
        priv = ec.derive_private_key(d, ec.SECP256R1())
        z("public key = OpenSSL", roh(priv.public_key()) == pub)
        m = secrets.token_bytes(secrets.randbelow(300) + 1)
        sig = K.ecdsa_signieren(d, m)
        try:
            ossl_pub(pub).verify(encode_dss_signature(int.from_bytes(sig[:32], "big"), int.from_bytes(sig[32:], "big")), m, ec.ECDSA(hashes.SHA256()))
            z("our signature, OpenSSL verifies", True)
        except InvalidSignature:
            z("our signature, OpenSSL verifies", False)
        r, s = decode_dss_signature(priv.sign(m, ec.ECDSA(hashes.SHA256())))
        z("OpenSSL signature, we verify", K.ecdsa_pruefen(pub, m, r.to_bytes(32, "big") + s.to_bytes(32, "big")))
        kaputt = bytearray(sig)
        kaputt[secrets.randbelow(64)] ^= 1 << secrets.randbelow(8)
        z("tampered signature rejected", not K.ecdsa_pruefen(pub, m, bytes(kaputt)) and not K.ecdsa_pruefen(pub, m + b"x", sig))
        d2, pub2 = K.schluesselpaar()
        priv2 = ec.derive_private_key(d2, ec.SECP256R1())
        geteilt = priv.exchange(ec.ECDH(), ossl_pub(pub2))
        z("ECDH = OpenSSL (both directions)", K.ecdh(d, pub2) == geteilt == K.ecdh(d2, pub) == priv2.exchange(ec.ECDH(), ossl_pub(pub)))
        ikm, salz, info, n = secrets.token_bytes(32), secrets.token_bytes(16), secrets.token_bytes(8), secrets.choice((16, 32, 64))
        z("HKDF-SHA256 = OpenSSL", K.hkdf(ikm, salz, info, n) == HKDF(hashes.SHA256(), n, salz, info).derive(ikm))
        r_fest = K.ecdsa_signieren(d_fest, m)[:32]
        z("no repeated signing nonce", r_fest not in r_gesehen)
        r_gesehen.add(r_fest)
    for name, (gut, schlecht) in zaehler.items():
        melde("OpenSSL comparison: " + name, gut, schlecht)


def eigene(K, runden):
    gut = schlecht = 0
    for _ in range(max(50, runden // 10)):
        wk_d, wk_pub = K.schluesselpaar()
        dev_d, dev_pub = K.schluesselpaar()
        gid, tag = secrets.token_bytes(8), 20000 + secrets.randbelow(5000)
        th, tg = secrets.token_bytes(32), secrets.token_bytes(32)
        u = K.umschlag_bauen(wk_d, dev_pub, gid, tag, th, tg)
        ok = K.umschlag_oeffnen(dev_d, wk_pub, tag, u) == (th, tg)
        x = bytearray(u)
        x[8 + secrets.randbelow(len(u) - 8)] ^= 1
        ok = ok and K.umschlag_oeffnen(dev_d, wk_pub, tag, bytes(x)) is None and K.umschlag_oeffnen(dev_d, wk_pub, tag + 1, u) is None
        gut, schlecht = (gut + 1, schlecht) if ok else (gut, schlecht + 1)
    melde("day-code envelope TD2: round trip + tampering", gut, schlecht)
    if not hasattr(K, "rueck_oeffnen"):
        return
    gut = schlecht = 0
    for _ in range(max(50, runden // 10)):
        srv_d, srv_pub = K.schluesselpaar()
        wk_d, wk_pub = K.schluesselpaar()
        daten = secrets.token_bytes(secrets.randbelow(500) + 1)
        roh = K.rueck_verpacken(srv_d, wk_pub, 7, daten)
        ok = K.rueck_oeffnen(wk_d, roh, srv_pub) == (7, srv_pub, daten)
        x = bytearray(roh)
        x[secrets.randbelow(len(roh))] ^= 1
        try:
            K.rueck_oeffnen(wk_d, bytes(x), srv_pub)
            ok = False
        except ValueError:
            pass
        gut, schlecht = (gut + 1, schlecht) if ok else (gut, schlecht + 1)
    melde("return film BVR1: round trip + tampering", gut, schlecht)


def main():
    runden = int(sys.argv[1]) if len(sys.argv) > 1 else 1000
    kopien = [(n, p) for n, p in KOPIEN if os.path.exists(p)]
    if len(sys.argv) > 2:
        kopien = [("given file", p) for p in sys.argv[2:]]
    for name, pfad in kopien:
        print("tag_krypto.py (%s): %s" % (name, os.path.relpath(pfad, WURZEL) if pfad.startswith(WURZEL) else pfad))
        K = laden(pfad)
        wycheproof(K)
        gegenprobe(K, runden)
        eigene(K, runden)
    print()
    if FEHLER:
        print("FAILED:", ", ".join(FEHLER))
        sys.exit(1)
    print("ALL PASSED")


if __name__ == "__main__":
    main()
