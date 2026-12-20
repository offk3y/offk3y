import hashlib
import hmac
import secrets


try:
    from cryptography.hazmat.primitives import hashes as _oh
    from cryptography.hazmat.primitives.asymmetric import ec as _oec
    from cryptography.hazmat.primitives.asymmetric.utils import decode_dss_signature as _odss
except Exception:
    _oec = None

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
    y3 = (m * (s - x3) - 8 * pow(y, 4, P)) % P
    return x3, y3, 2 * y * z % P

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
    y3 = (r * (v - x3) - s1 * hhh) % P
    return x3, y3, z1 * z2 * h % P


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


def auf_kurve(pt):
    return pt is not None and 0 <= pt[0] < P and 0 <= pt[1] < P and (pt[1] * pt[1] - (pt[0] ** 3 + A * pt[0] + B)) % P == 0


def pub_lesen(roh):

    if len(roh) != 65 or roh[0] != 4:
        raise ValueError("kein oeffentlicher P-256-Schluessel")
    pt = (int.from_bytes(roh[1:33], "big"), int.from_bytes(roh[33:], "big"))
    if not auf_kurve(pt):
        raise ValueError("Punkt nicht auf der Kurve")
    return pt


def pub_bytes(pt):
    return b"\x04" + pt[0].to_bytes(32, "big") + pt[1].to_bytes(32, "big")


def _openssl_privat(d):
    return _oec.derive_private_key(int(d), _oec.SECP256R1())


def _pub_von(d):
    if _oec is not None:
        from cryptography.hazmat.primitives import serialization as _os
        return _openssl_privat(d).public_key().public_bytes(_os.Encoding.X962, _os.PublicFormat.UncompressedPoint)
    return pub_bytes(_mal(d, G))


def schluesselpaar():
    d = secrets.randbelow(N - 1) + 1
    return d, _pub_von(d)


def ecdh(d, pub65):
    q = pub_lesen(pub65)
    if _oec is not None:
        return _openssl_privat(d).exchange(_oec.ECDH(), _oec.EllipticCurvePublicKey.from_encoded_point(_oec.SECP256R1(), bytes(pub65)))
    pt = _mal(d, q)
    if pt is None:
        raise ValueError("ECDH ergibt Unendlich")
    return pt[0].to_bytes(32, "big")


def ecdsa_signieren(d, nachricht):
    if _oec is not None:
        r, s_ = _odss(_openssl_privat(d).sign(bytes(nachricht), _oec.ECDSA(_oh.SHA256())))
        return r.to_bytes(32, "big") + s_.to_bytes(32, "big")
    h = int.from_bytes(hashlib.sha256(nachricht).digest(), "big")
    while True:
        k = secrets.randbelow(N - 1) + 1
        r = _mal(k, G)[0] % N
        if r == 0:
            continue
        s = pow(k, -1, N) * (h + r * d) % N
        if s:
            return r.to_bytes(32, "big") + s.to_bytes(32, "big")


def ecdsa_pruefen(pub65, nachricht, sig64):
    try:
        q = pub_lesen(pub65)
    except ValueError:
        return False
    if len(sig64) != 64:
        return False
    r, s = int.from_bytes(sig64[:32], "big"), int.from_bytes(sig64[32:], "big")
    if not (0 < r < N and 0 < s < N):
        return False
    h = int.from_bytes(hashlib.sha256(nachricht).digest(), "big")
    w = pow(s, -1, N)
    p1 = _mal(h * w % N, G)
    p2 = _mal(r * w % N, q)
    summe = _add((p1[0], p1[1], 1) if p1 else UNENDLICH, (p2[0], p2[1], 1) if p2 else UNENDLICH)
    pt = _affin(summe)
    return pt is not None and pt[0] % N == r


def hkdf(ikm, salt, info, laenge=32):
    prk = hmac.new(salt, ikm, hashlib.sha256).digest()
    aus, t, i = b"", b"", 1
    while len(aus) < laenge:
        t = hmac.new(prk, t + info + bytes([i]), hashlib.sha256).digest()
        aus += t
        i += 1
    return aus[:laenge]


def gid_von(enc65, sig65):
    return hashlib.sha256(b"QRKG" + enc65 + sig65).digest()[:8]


def _tag4(tag):
    return int(tag).to_bytes(4, "big")


def _schluessel(z, tag, gid, qw=None):


    if qw:
        return hkdf(z + bytes(qw), b"TD3" + _tag4(tag), b"TD3 key" + gid, 32)
    return hkdf(z, b"TD2" + _tag4(tag), b"TD2 key" + gid, 32)


def _td2_strom(k, mac):
    return hmac.new(k, b"TD2 ks" + mac + b"\x01", hashlib.sha256).digest() + hmac.new(k, b"TD2 ks" + mac + b"\x02", hashlib.sha256).digest()

def umschlag_bauen(wk_d, enc65, gid, tag, t_heute, t_gestern, qw=None):
    k = _schluessel(ecdh(wk_d, enc65), tag, gid, qw)
    klar = t_heute + (t_gestern or bytes(32))
    mac = hmac.new(k, b"TD2 mac" + _tag4(tag) + gid + klar, hashlib.sha256).digest()[:16]
    ct = bytes(a ^ b for a, b in zip(klar, _td2_strom(k, mac)))
    return gid + ct + mac

def umschlag_oeffnen(dev_d, wk_pub65, tag, umschlag, qw=None):

    gid, ct, mac = umschlag[:8], umschlag[8:72], umschlag[72:88]
    k = _schluessel(ecdh(dev_d, wk_pub65), tag, gid, qw)
    klar = bytes(a ^ b for a, b in zip(ct, _td2_strom(k, mac)))
    soll = hmac.new(k, b"TD2 mac" + _tag4(tag) + gid + klar, hashlib.sha256).digest()[:16]
    if not hmac.compare_digest(soll, mac):
        return None
    return klar[:32], klar[32:]


def quanten_qr(gid, qw):

    return "QRTQ." + b64u(bytes(gid) + bytes(qw))

def quanten_pruefzahl(qw):

    return "%06d" % (int.from_bytes(hmac.new(bytes(qw), b"TQ1 pruef", hashlib.sha256).digest()[:4], "big") % 1000000)


RES_NR_MARKE = b"BVNR\x00\x00"

def nummer_normal(text):

    z = "".join(str(text or "").split())
    if len(z) != 20 or any(c not in "0123456789" for c in z):
        return None
    return " ".join(z[i:i + 4] for i in range(0, 20, 4))

def sicherheitsnummer(adr_hex, pub_hex):
    h = hashlib.sha256(("BVK1" + str(adr_hex) + str(pub_hex or "")).encode("utf-8")).digest()
    return " ".join("%04d" % (((h[2 * i] << 8) | h[2 * i + 1]) % 10000) for i in range(5))


def reservierung_bytes(res):

    n = nummer_normal(res)
    if n:
        return RES_NR_MARKE + b"".join(int(b).to_bytes(2, "big") for b in n.split())
    return bytes.fromhex(res)


def reservierung_text(b16):

    b16 = bytes(b16)
    if b16[:6] == RES_NR_MARKE:
        return " ".join("%04d" % int.from_bytes(b16[6 + 2 * i:8 + 2 * i], "big") for i in range(5))
    return b16.hex()

def paket_bauen(ws_d, tag, umschlaege, register, freigaben=(), laufzeiten=(), lizenzen=None, codes=None, extras=None, sperren=None,
                reserviert=None, nachrichten=None, zugang=None, auftraege=None, kuriere=None, kurier_namen=None, bloecke=None):

    if codes is not None:
        ex = extras or {}

        res = sorted(set((bytes(g), bytes(a)) for g, a in (reserviert or ()) if len(g) == 8 and len(a) == 16))

        nm = [(int(a), bytes(z)[:16].ljust(16, bytes(1)), int(i), str(tx).encode("utf-8")[:1200]) for a, z, i, tx in (nachrichten or ())]


        tdpa = zugang is not None
        if tdpa and len(zugang) != ZUGANG_BLOCK_L:
            raise ValueError("Zugang-Block falsch")
        au = [(bytes(i)[:8].ljust(8, bytes(1)), max(0, min(255, int(s)))) for i, s in (auftraege or ())] if tdpa else []
        sp = sorted(set(sperren)) if sperren is not None else ([] if (res or nm or tdpa) else None)

        tdpb = tdpa and kuriere is not None
        ku = sorted(set(bytes(k)[:4] for k in (kuriere or ()) if len(bytes(k)) >= 4)) if tdpb else []
        nb = bytes(kurier_namen or b"") if tdpb else b""

        tdpc = tdpb and bloecke is not None
        bl = [(bytes(ty)[:4].ljust(4, b" "), bytes(da)) for ty, da in (bloecke or ())] if tdpc else []
        art = b"TDPC" if tdpc else b"TDPB" if tdpb else b"TDPA" if tdpa else b"TDP9" if nm else b"TDP8" if res else b"TDP6" if sp is None else b"TDP7"
        kopf = art + (_tag4(tag) + len(umschlaege).to_bytes(4, "big") + len(register).to_bytes(4, "big")
                + len(freigaben).to_bytes(4, "big") + len(lizenzen or ()).to_bytes(4, "big") + len(codes).to_bytes(4, "big")
                + (len(sp).to_bytes(4, "big") if sp is not None else b"") + (len(res).to_bytes(4, "big") if (res or nm or tdpa) else b"")
                + (len(nm).to_bytes(4, "big") if (nm or tdpa) else b"") + (len(au).to_bytes(4, "big") if tdpa else b""))
        koerper = (kopf + b"".join(sorted(umschlaege)) + b"".join(g + s for g, s in register)
                   + b"".join(g + int(z).to_bytes(8, "big") for g, z in freigaben)
                   + b"".join(g + max(0, min(65535, int(m))).to_bytes(2, "big") + int(f).to_bytes(4, "big") + int(h).to_bytes(4, "big")
                              + max(0, min(65535, int(o))).to_bytes(2, "big") for g, m, f, h, o in (lizenzen or ()))
                   + b"".join(hsh + bytes([int(m)]) for hsh, m in codes)
                   + (ex.get("admin") or bytes(32)) + (ex.get("wk_pub") or bytes(65)) + int(ex.get("rueck_ack") or 0).to_bytes(8, "big")
                   + (b"".join(sp) if sp is not None else b"") + b"".join(g + a for g, a in res)
                   + b"".join(bytes([a]) + z + i.to_bytes(4, "big") + len(tx).to_bytes(2, "big") + tx for a, z, i, tx in nm)
                   + ((bytes(zugang) + b"".join(i + bytes([s]) for i, s in au)) if tdpa else b"")
                   + ((len(ku).to_bytes(4, "big") + b"".join(ku) + len(nb).to_bytes(4, "big") + nb) if tdpb else b"")
                   + ((len(bl).to_bytes(4, "big") + b"".join(ty + len(da).to_bytes(4, "big") + da for ty, da in bl)) if tdpc else b""))
        return koerper + ecdsa_signieren(ws_d, koerper)
    if lizenzen is not None:
        kopf = (b"TDP5" + _tag4(tag) + len(umschlaege).to_bytes(4, "big") + len(register).to_bytes(4, "big")
                + len(freigaben).to_bytes(4, "big") + len(lizenzen).to_bytes(4, "big"))
        koerper = (kopf + b"".join(sorted(umschlaege)) + b"".join(g + s for g, s in register)
                   + b"".join(g + int(z).to_bytes(8, "big") for g, z in freigaben)
                   + b"".join(g + max(0, min(65535, int(m))).to_bytes(2, "big") + int(f).to_bytes(4, "big") + int(h).to_bytes(4, "big")
                              + max(0, min(65535, int(o))).to_bytes(2, "big") for g, m, f, h, o in lizenzen))
        return koerper + ecdsa_signieren(ws_d, koerper)
    kopf = (b"TDP4" + _tag4(tag) + len(umschlaege).to_bytes(4, "big") + len(register).to_bytes(4, "big")
            + len(freigaben).to_bytes(4, "big") + len(laufzeiten).to_bytes(4, "big"))
    koerper = (kopf + b"".join(sorted(umschlaege)) + b"".join(g + s for g, s in register)
               + b"".join(g + int(z).to_bytes(8, "big") for g, z in freigaben)
               + b"".join(e[0] + int(e[1]).to_bytes(4, "big") + bytes([max(0, min(255, int(e[2]) if len(e) > 2 else 0))])
                          for e in laufzeiten))
    return koerper + ecdsa_signieren(ws_d, koerper)

def paket_lesen(roh, ws_pub65, mit_laufzeit=False, mit_monate=False, mit_lizenz=False, mit_alles=False):

    art = roh[:4]
    tdpc = art == b"TDPC"
    tdpb = art in (b"TDPB", b"TDPC")
    tdpa = art in (b"TDPA", b"TDPB", b"TDPC")
    neu6 = art in (b"TDP6", b"TDP7", b"TDP8", b"TDP9", b"TDPA", b"TDPB", b"TDPC")
    mit_sp = art in (b"TDP7", b"TDP8", b"TDP9", b"TDPA", b"TDPB", b"TDPC")
    mit_res = art in (b"TDP8", b"TDP9", b"TDPA", b"TDPB", b"TDPC")
    kopf_l = 44 if tdpa else 40 if art == b"TDP9" else 36 if art == b"TDP8" else 32 if art == b"TDP7" else 28 if art == b"TDP6" else 24 if art in (b"TDP3", b"TDP4", b"TDP5") else 20
    if art not in (b"TDP2", b"TDP3", b"TDP4", b"TDP5", b"TDP6", b"TDP7", b"TDP8", b"TDP9", b"TDPA", b"TDPB", b"TDPC") or len(roh) < kopf_l + 64:
        raise ValueError("kein Tagespaket (TDP2-TDPB)")
    lz_l = 20 if art in (b"TDP5", b"TDP6", b"TDP7", b"TDP8", b"TDP9", b"TDPA", b"TDPB", b"TDPC") else 13 if art == b"TDP4" else 12
    n_c = int.from_bytes(roh[24:28], "big") if neu6 else 0
    n_s = int.from_bytes(roh[28:32], "big") if mit_sp else 0
    n_v = int.from_bytes(roh[32:36], "big") if mit_res else 0
    n_m = int.from_bytes(roh[36:40], "big") if art in (b"TDP9", b"TDPA", b"TDPB", b"TDPC") else 0
    n_a = int.from_bytes(roh[40:44], "big") if tdpa else 0
    ex_l = 105 if neu6 else 0
    koerper, sig = roh[:-64], roh[-64:]
    if not ecdsa_pruefen(ws_pub65, koerper, sig):
        raise ValueError("Siegel der Werkstatt stimmt nicht")
    tag = int.from_bytes(roh[4:8], "big")
    n_u, n_r, n_f = int.from_bytes(roh[8:12], "big"), int.from_bytes(roh[12:16], "big"), int.from_bytes(roh[16:20], "big")
    n_l = int.from_bytes(roh[20:24], "big") if art in (b"TDP3", b"TDP4", b"TDP5", b"TDP6", b"TDP7", b"TDP8", b"TDP9", b"TDPA", b"TDPB", b"TDPC") else 0
    fest = kopf_l + n_u * 88 + n_r * 73 + n_f * 16 + n_l * lz_l + n_c * 17 + ex_l + n_s * 8 + n_v * 24
    nachrichten, q = [], fest
    for _ in range(n_m):
        if q + 23 > len(koerper):
            raise ValueError("Paketgroesse passt nicht")
        ln = int.from_bytes(koerper[q + 21:q + 23], "big")
        if q + 23 + ln > len(koerper):
            raise ValueError("Paketgroesse passt nicht")
        nachrichten.append((koerper[q], koerper[q + 1:q + 17], int.from_bytes(koerper[q + 17:q + 21], "big"),
                            koerper[q + 23:q + 23 + ln].decode("utf-8", "replace")))
        q += 23 + ln
    zugang, auftraege, kuriere, kurier_namen = None, {}, None, None
    if tdpa:
        if (q + ZUGANG_BLOCK_L + 9 * n_a != len(koerper)) if not tdpb else (q + ZUGANG_BLOCK_L + 9 * n_a + 8 > len(koerper)):
            raise ValueError("Paketgroesse passt nicht")
        zugang = koerper[q:q + ZUGANG_BLOCK_L]
        q += ZUGANG_BLOCK_L
        for _ in range(n_a):
            auftraege[koerper[q:q + 8]] = koerper[q + 8]
            q += 9
        if tdpb:
            n_k = int.from_bytes(koerper[q:q + 4], "big")
            q += 4
            if q + 4 * n_k + 4 > len(koerper):
                raise ValueError("Paketgroesse passt nicht")
            kuriere = [koerper[q + 4 * i:q + 4 * i + 4] for i in range(n_k)]
            q += 4 * n_k
            ln = int.from_bytes(koerper[q:q + 4], "big")
            q += 4
            if (q + ln != len(koerper)) if not tdpc else (q + ln + 4 > len(koerper)):
                raise ValueError("Paketgroesse passt nicht")
            kurier_namen = koerper[q:q + ln]
            q += ln
    bloecke = {}
    if tdpc:
        n_b = int.from_bytes(koerper[q:q + 4], "big")
        q += 4
        for _ in range(n_b):
            if q + 8 > len(koerper):
                raise ValueError("Paketgroesse passt nicht")
            ty, ln = koerper[q:q + 4].decode("ascii", "replace"), int.from_bytes(koerper[q + 4:q + 8], "big")
            if q + 8 + ln > len(koerper):
                raise ValueError("Paketgroesse passt nicht")
            bloecke.setdefault(ty, []).append(koerper[q + 8:q + 8 + ln])
            q += 8 + ln
    if len(koerper) != q:
        raise ValueError("Paketgroesse passt nicht")
    umschlaege, register, freigaben, laufzeiten, monate, lizenzen, p = {}, {}, {}, {}, {}, {}, kopf_l
    for _ in range(n_u):
        u = roh[p:p + 88]
        umschlaege[u[:8]] = u
        p += 88
    for _ in range(n_r):
        register[roh[p:p + 8]] = roh[p + 8:p + 73]
        p += 73
    for _ in range(n_f):
        freigaben[roh[p:p + 8]] = int.from_bytes(roh[p + 8:p + 16], "big")
        p += 16
    for _ in range(n_l):
        g = roh[p:p + 8]
        if lz_l == 20:
            m, f = int.from_bytes(roh[p + 8:p + 10], "big"), int.from_bytes(roh[p + 10:p + 14], "big")
            h, o = int.from_bytes(roh[p + 14:p + 18], "big"), int.from_bytes(roh[p + 18:p + 20], "big")
            lizenzen[g] = (m, f, h, o)
            laufzeiten[g], monate[g] = h, 0
        else:
            laufzeiten[g] = int.from_bytes(roh[p + 8:p + 12], "big")
            monate[g] = roh[p + 12] if lz_l == 13 else 0
            lizenzen[g] = (monate[g], None, laufzeiten[g], None)
        p += lz_l
    codes = {}
    for _ in range(n_c):
        codes[roh[p:p + 16]] = roh[p + 16]
        p += 17
    extras = {}
    if ex_l:
        extras = {"admin": roh[p:p + 32] if any(roh[p:p + 32]) else None, "wk_pub": roh[p + 32:p + 97] if any(roh[p + 32:p + 97]) else None,
                  "rueck_ack": int.from_bytes(roh[p + 97:p + 105], "big")}
        p += ex_l
    sperren = [roh[p + 8 * i:p + 8 * i + 8] for i in range(n_s)] if mit_sp else None
    p += 8 * n_s
    reserviert = None
    if mit_res:
        reserviert = {roh[p + 24 * i:p + 24 * i + 8]: roh[p + 24 * i + 8:p + 24 * i + 24] for i in range(n_v)}
    if mit_alles:
        return {"art": art.decode(), "tag": tag, "umschlaege": umschlaege, "register": register, "freigaben": freigaben,
                "lizenzen": lizenzen, "codes": codes if neu6 else None, "extras": extras, "sperren": sperren, "reserviert": reserviert,
                "nachrichten": nachrichten, "zugang": zugang, "auftraege": auftraege if tdpa else None,
                "kuriere": kuriere, "kurier_namen": kurier_namen, "bloecke": bloecke}
    if mit_lizenz:
        return tag, umschlaege, register, freigaben, lizenzen
    if mit_monate:
        return tag, umschlaege, register, freigaben, laufzeiten, monate
    if mit_laufzeit:
        return tag, umschlaege, register, freigaben, laufzeiten
    return tag, umschlaege, register, freigaben


def bindung_pruefen(sig_pub65, daten, sig64):
    return ecdsa_pruefen(sig_pub65, b"TB1" + daten, sig64)


def bindung2_pruefen(sig_pub65, daten97, sig64):

    return ecdsa_pruefen(sig_pub65, b"TB2" + daten97, sig64)


def b64u(b):
    import base64
    return base64.urlsafe_b64encode(b).rstrip(b"=").decode("ascii")


def von_b64u(s):
    import base64
    return base64.urlsafe_b64decode(s + "=" * (-len(s) % 4))


CODE_ZEICHEN = "0123456789ABCDEFGHJKMNPQRSTVWXYZ"
CODE_MONATE = {"3": 3, "6": 6, "C": 12}

def code_normal(text):

    t = "".join(ch for ch in str(text).upper() if ch.isalnum())
    return t.replace("O", "0").replace("I", "1").replace("L", "1")


def code_neu(monate):
    m = {3: "3", 6: "6", 12: "C"}[int(monate)]
    import secrets
    z = "".join(secrets.choice(CODE_ZEICHEN) for _ in range(16))
    return "OK%s-%s" % (m, "-".join(z[i:i + 4] for i in range(0, 16, 4)))

def code_hash(text):
    return hashlib.sha256(b"BVL1" + code_normal(text).encode()).digest()[:16]


def code_monate(text):
    n = code_normal(text)
    return CODE_MONATE.get(n[2:3]) if n.startswith("0K") and len(n) in (15, 19) else None


def _strom(k, nonce, n):


    teile = []
    for i in range((n + 31) // 32):
        teile.append(hmac.new(k, b"BVR strom" + nonce + i.to_bytes(4, "big"), hashlib.sha256).digest())
    return b"".join(teile)[:n]


def _xor(a, b):

    if not a:
        return b""
    return (int.from_bytes(a, "big") ^ int.from_bytes(b[:len(a)], "big")).to_bytes(len(a), "big")

def rueck_verpacken(srv_d, wk_pub65, nr, daten):

    import secrets
    srv_pub = _pub_von(srv_d)
    nonce = secrets.token_bytes(16)
    k = hkdf(ecdh(srv_d, wk_pub65), b"BVR1", nonce, 64)
    kopf = b"BVR1" + int(nr).to_bytes(8, "big") + srv_pub + nonce
    ct = _xor(daten, _strom(k[:32], nonce, len(daten)))
    return kopf + ct + hmac.new(k[32:], kopf + ct, hashlib.sha256).digest()[:16]


def problem_oeffnen(wk_d, roh):
    if len(roh) < 4 + 65 + 16 + 16 or roh[:4] != b"BVP1":
        raise ValueError("keine Problem-Meldung")
    eph, nonce = roh[4:69], roh[69:85]
    pub_lesen(eph)
    z = ecdh(wk_d, eph)
    k_enc, k_mac = hashlib.sha256(b"BVP1 k" + z).digest(), hashlib.sha256(b"BVP1 m" + z).digest()
    ct, mac = roh[85:-16], roh[-16:]
    if not hmac.compare_digest(hmac.new(k_mac, roh[:85] + ct, hashlib.sha256).digest()[:16], mac):
        raise ValueError("Problem-Meldung veraendert")
    strom, i = b"", 0
    while len(strom) < len(ct):
        strom += hmac.new(k_enc, b"BVP1 strom" + nonce + i.to_bytes(4, "big"), hashlib.sha256).digest()
        i += 1
    return bytes(a ^ b for a, b in zip(ct, strom)).decode("utf-8", "replace")
def rueck_oeffnen(wk_d, roh, srv_pub_erwartet=None):

    if len(roh) < 4 + 8 + 65 + 16 + 16 or roh[:4] != b"BVR1":
        raise ValueError("kein Rueckfilm")
    nr, srv_pub, nonce = int.from_bytes(roh[4:12], "big"), roh[12:77], roh[77:93]
    if srv_pub_erwartet is not None and srv_pub != srv_pub_erwartet:
        raise ValueError("Rueckfilm von einem fremden Server")
    pub_lesen(srv_pub)
    k = hkdf(ecdh(wk_d, srv_pub), b"BVR1", nonce, 64)
    kopf, ct, mac = roh[:93], roh[93:-16], roh[-16:]
    if not hmac.compare_digest(hmac.new(k[32:], kopf + ct, hashlib.sha256).digest()[:16], mac):
        raise ValueError("Rueckfilm veraendert oder nicht fuer diese Werkstatt")
    return nr, srv_pub, bytes(a ^ b for a, b in zip(ct, _strom(k[:32], nonce, len(ct))))


ZUGANG_L = 4 + 65 + 65 + 16 + 65
ZUGANG_BLOCK_L = ZUGANG_L + 64


def zugang_bauen(ws_d, nr, sig65=None, dh65=None, adr16=None, auth65=None):

    daten = int(nr).to_bytes(4, "big") + bytes(sig65 or bytes(65)) + bytes(dh65 or bytes(65)) + bytes(adr16 or bytes(16)) + bytes(auth65 or bytes(65))
    return daten + ecdsa_signieren(ws_d, b"OKAZ1" + daten)


def zugang_lesen(block):

    if not block or len(block) != ZUGANG_BLOCK_L:
        return None
    d = bytes(block[:ZUGANG_L])
    nr = int.from_bytes(d[:4], "big")
    if not any(d[4:]):
        return {"nr": nr, "aus": True}
    return {"nr": nr, "aus": False, "sig": d[4:69], "dh": d[69:134], "adr": d[134:150].hex(), "auth": d[150:215], "block": bytes(block)}


def okad_lesen(text):
    t = str(text or "").strip()
    if not t.startswith("OKAD1."):
        raise ValueError("kein Einrichtungs-Code des Admin-OFFK3Y")
    roh = von_b64u(t[6:])
    if len(roh) != 65 + 65 + 16 + 64:
        raise ValueError("Einrichtungs-Code unvollstaendig")
    sig65, dh65, adr = roh[:65], roh[65:130], roh[130:146]
    pub_lesen(sig65)
    pub_lesen(dh65)
    if not ecdsa_pruefen(sig65, b"OKAD1" + roh[:146], roh[146:]):
        raise ValueError("Unterschrift im Einrichtungs-Code stimmt nicht")
    return sig65, dh65, adr.hex()


def okae_lesen(text):

    t = str(text or "").strip()
    if not t.startswith("OKAE1."):
        raise ValueError("kein Einrichtungs-Code des OFFK3Y-Schluessels")
    pub = von_b64u(t[6:])
    if len(pub) != 65:
        raise ValueError("Einrichtungs-Code unvollstaendig")
    pub_lesen(pub)
    return pub


def oka_lesen(text, auth65):

    t = str(text or "").strip()
    if not t.startswith("OKA1."):
        raise ValueError("kein Code des OFFK3Y-Schluessels")
    roh = von_b64u(t[5:])
    if len(roh) != 78:
        raise ValueError("Code des OFFK3Y-Schluessels unvollstaendig")
    if roh[:4] != hashlib.sha256(bytes(auth65)).digest()[:4]:
        raise ValueError("Code von einem fremden OFFK3Y-Schluessel")
    if not ecdsa_pruefen(bytes(auth65), b"OKA1" + roh[:14], roh[14:]):
        raise ValueError("Unterschrift des OFFK3Y-Schluessels stimmt nicht")
    return int.from_bytes(roh[4:8], "big"), int.from_bytes(roh[8:14], "big")


def admin_pruefen(sig65, art, text, sig_b64):

    try:
        s = von_b64u(str(sig_b64 or ""))
    except Exception:
        return False
    return len(s) == 64 and ecdsa_pruefen(bytes(sig65), str(art).encode() + b"|" + str(text).encode("utf-8"), s)
