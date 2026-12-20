import os, re, sys
HIER = os.path.dirname(os.path.abspath(__file__))
DL1, DL2 = r"C:\OffKey\_downloads_scure_2026-12-04", r"C:\OffKey\_downloads_noble_2026-11-25"
PAKETE = {
    "@scure/btc-signer": (os.path.join(DL1, "btc-signer", "package"), "sc"),
    "@scure/bip32": (os.path.join(DL1, "bip32", "package"), "b32"),
    "@scure/bip39": (os.path.join(DL1, "bip39", "package"), "b39"),
    "@scure/base": (os.path.join(DL1, "base", "package"), "bs"),
    "micro-packed": (os.path.join(DL1, "micro-packed", "package"), "mp"),
    "@noble/curves": (os.path.join(DL2, "curves", "package"), "nc"),
    "@noble/hashes": (os.path.join(DL2, "hashes", "package"), "nh"),
}
IMPORT = re.compile(r"""((?:\bimport|\bexport)\s[^'";]*?\bfrom\s*|\bimport\s*)(['"])([^'"]+)\2""")
erledigt = {}


def aufloesen(spec, von):
    if spec.startswith("."):
        return os.path.normpath(os.path.join(os.path.dirname(von), spec))
    for name, (ordner, _) in PAKETE.items():
        if spec == name:
            return os.path.normpath(os.path.join(ordner, "index.js"))
        if spec.startswith(name + "/"):
            rest = spec[len(name) + 1:]
            return os.path.normpath(os.path.join(ordner, rest if rest.endswith(".js") else rest + ".js"))
    raise SystemExit("Unbekannter Import %r in %s" % (spec, von))


def flach(pfad):
    for name, (ordner, kurz) in PAKETE.items():
        o = os.path.normpath(ordner) + os.sep
        if pfad.startswith(o):
            return "b_" + kurz + "_" + pfad[len(o):].replace(os.sep, "_")
    raise SystemExit("ausserhalb der Pakete: " + pfad)


def bearbeiten(pfad, ziel_name):
    if pfad in erledigt:
        return erledigt[pfad]
    erledigt[pfad] = ziel_name
    text = open(pfad, encoding="utf-8").read()
    def ersetzen(m):
        q = aufloesen(m.group(3), pfad)
        if not os.path.isfile(q):
            raise SystemExit("fehlt: %s (aus %s)" % (q, pfad))
        return m.group(1) + m.group(2) + "./" + bearbeiten(q, flach(q)) + m.group(2)
    neu = IMPORT.sub(ersetzen, text)
    neu = re.sub(r"//# sourceMappingURL=.*$", "", neu, flags=re.M)
    if ziel_name != "krypto_btc.js":
        open(os.path.join(HIER, ziel_name), "w", encoding="utf-8", newline="\n").write(neu)
    else:
        open(os.path.join(HIER, "krypto_btc_mod.js"), "w", encoding="utf-8", newline="\n").write(neu)
    return ziel_name


for alt in os.listdir(HIER):
    if alt.startswith("b_") and alt.endswith(".js"):
        os.remove(os.path.join(HIER, alt))
bearbeiten(os.path.join(HIER, "krypto_btc.js"), "krypto_btc.js")
groesse = sum(os.path.getsize(os.path.join(HIER, f)) for f in os.listdir(HIER) if f.startswith("b_"))
print("ok:", len(erledigt) - 1, "Bausteine,", groesse // 1024, "KB  ->  krypto_btc_mod.js (Einstieg)")
verdacht = re.compile(r"\bstatic\s*\{|Object\.hasOwn\(|\.at\(-?\d|structuredClone\(|\?\?=|\|\|=|&&=")
for f in sorted(os.listdir(HIER)):
    if f.startswith("b_") or f == "krypto_btc_mod.js":
        t = open(os.path.join(HIER, f), encoding="utf-8").read()
        for m in verdacht.finditer(t):
            print("  Hinweis %s: %r" % (f, m.group(0)))
