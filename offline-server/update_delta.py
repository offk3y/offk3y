import difflib
import hashlib
import re
import zlib

ERSTER_BVU2 = 339
_STUECK = re.compile(rb"[^\n]*\n|[^\n]+")
_FEIN = re.compile(rb"[^,;{}]*[,;{}]|[^,;{}]+")


def stuecke(daten):
    aus = []
    for z in _STUECK.findall(daten):
        if len(z) > 200:
            aus.extend(_FEIN.findall(z))
        else:
            aus.append(z)
    return aus


def patch_bauen(alt, neu):
    a, b = stuecke(alt), stuecke(neu)
    sm = difflib.SequenceMatcher(None, a, b, autojunk=False)
    teile = []
    for op, i1, i2, j1, j2 in sm.get_opcodes():
        if op == "equal":
            teile.append(b"c%d\n" % sum(len(x) for x in a[i1:i2]))
            continue
        if i2 > i1:
            teile.append(b"s%d\n" % sum(len(x) for x in a[i1:i2]))
        if j2 > j1:
            neu_teil = b"".join(b[j1:j2])
            teile.append(b"i%d\n" % len(neu_teil) + neu_teil)
    return b"".join(teile)


def patch_anwenden(alt, patch):

    aus, p, q = bytearray(), 0, 0
    while p < len(patch):
        art = patch[p:p + 1]
        nl = patch.index(b"\n", p)
        n = int(patch[p + 1:nl])
        p = nl + 1
        if art == b"c":
            if q + n > len(alt):
                raise ValueError("Patch passt nicht")
            aus += alt[q:q + n]
            q += n
        elif art == b"s":
            q += n
        elif art == b"i":
            aus += patch[p:p + n]
            p += n
        else:
            raise ValueError("Patch kaputt")
    if q != len(alt):
        raise ValueError("Patch passt nicht")
    return bytes(aus)


def packen(roh):
    z = zlib.compressobj(9, zlib.DEFLATED, -15)
    return z.compress(roh) + z.flush()


def bvu2_bauen(ziel, basis, ziel_dateien, basis_dateien, signieren):

    if ziel <= basis:
        raise ValueError("Ziel-Build muss neuer sein als die Basis")
    kopf, daten, bsha, ueber = bytearray(), bytearray(), bytearray(), []
    for name, neu in ziel_dateien.items():
        nb = name.encode()
        alt = basis_dateien.get(name)
        if alt is not None and alt == neu:
            kopf += bytes([len(nb)]) + nb + b"\x02"
            bsha += hashlib.sha256(alt).digest()
            ueber.append((name, "gleich", 0))
            continue
        ganz = packen(neu)
        art, roh, gepackt = 0, neu, ganz
        if alt is not None:
            p = patch_bauen(alt, neu)
            if patch_anwenden(alt, p) != neu:
                raise RuntimeError("Patch-Selbstkontrolle fehlgeschlagen: " + name)
            pg = packen(p)
            if len(pg) < len(ganz):
                art, roh, gepackt = 1, p, pg
        if art == 1:
            bsha += hashlib.sha256(alt).digest()
        kopf += bytes([len(nb)]) + nb + bytes([art]) + len(neu).to_bytes(4, "big") + len(roh).to_bytes(4, "big") + \
            len(gepackt).to_bytes(4, "big") + hashlib.sha256(neu).digest()
        daten += gepackt
        ueber.append((name, "patch" if art == 1 else "ganz", len(gepackt)))
    if len(ziel_dateien) > 255:
        raise ValueError("zu viele Dateien")
    koerper = b"BVU2" + ziel.to_bytes(4, "big") + basis.to_bytes(4, "big") + hashlib.sha256(bytes(bsha)).digest() + \
        bytes([len(ziel_dateien)]) + bytes(kopf) + bytes(daten)
    return koerper + signieren(koerper), ueber


def bvu2_lesen(roh):

    assert roh[:4] == b"BVU2"
    ziel, basis, bsha, n = int.from_bytes(roh[4:8], "big"), int.from_bytes(roh[8:12], "big"), roh[12:44], roh[44]
    p, ein = 45, []
    for _ in range(n):
        nl = roh[p]; name = roh[p + 1:p + 1 + nl].decode(); p += 1 + nl
        art = roh[p]; p += 1
        if art == 2:
            ein.append({"name": name, "art": 2}); continue
        g, r, k = (int.from_bytes(roh[p + i:p + i + 4], "big") for i in (0, 4, 8))
        ein.append({"name": name, "art": art, "groesse": g, "roh": r, "gepackt": k, "sha": roh[p + 12:p + 44]}); p += 44
    for e in ein:
        if e["art"] != 2:
            e["daten"] = zlib.decompress(roh[p:p + e["gepackt"]], -15); p += e["gepackt"]
    return {"ziel": ziel, "basis": basis, "bsha": bsha, "eintraege": ein, "rest": len(roh) - 64 - p}
