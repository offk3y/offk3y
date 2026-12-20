
_REGEX_NACH = set("(,=:[!&|?{};+-*%<>~^")
_REGEX_WORTE = {"return", "typeof", "instanceof", "in", "of", "new", "delete", "void", "throw", "case", "do", "else",
                "yield", "await"}


def _zeilen_aufraeumen(text, kommentar_zeilen):

    raus = []
    for nr, zeile in enumerate(text.split("\n")):
        if nr in kommentar_zeilen and not zeile.strip():
            continue
        raus.append(zeile.rstrip() if nr in kommentar_zeilen else zeile)
    return "\n".join(raus)

def js_ohne(text):
    a, n, i = [], len(text), 0
    zeile = 0
    kz = set()
    stapel = []
    tiefe = 0
    letztes = ""
    wort = ""
    luecke = False

    def vorlage(i):
        while i < n:
            c = text[i]
            if c == "\\":
                i += 2
                continue
            if c == "`":
                return i + 1, False
            if c == "$" and i + 1 < n and text[i + 1] == "{":
                return i + 2, True
            i += 1
        return n, False

    while i < n:
        c = text[i]
        if c == "\n":
            zeile += 1

        if c == "}" and stapel and tiefe == stapel[-1]:
            stapel.pop()
            j, offen = vorlage(i + 1)
            a.append(text[i:j]); zeile += text[i:j].count("\n")
            if offen:
                stapel.append(tiefe)
            i = j; letztes = "`"; wort = ""
            continue
        if c in "{([":
            tiefe += 1 if c == "{" else 0
        if c == "}":
            tiefe -= 1
        if c == "/" and i + 1 < n and text[i + 1] == "/":
            j = text.find("\n", i)
            j = n if j < 0 else j
            kz.add(zeile)
            i = j
            continue
        if c == "/" and i + 1 < n and text[i + 1] == "*":
            j = text.find("*/", i + 2)
            j = n if j < 0 else j + 2
            stueck = text[i:j]
            umbr = stueck.count("\n")
            for z in range(zeile, zeile + umbr + 1):
                kz.add(z)
            a.append("\n" * umbr if umbr else " ")
            zeile += umbr
            i = j
            continue
        if c in "'\"":
            j = i + 1
            while j < n and text[j] != c:
                if text[j] == "\\":
                    j += 1
                elif text[j] == "\n":
                    break
                j += 1
            a.append(text[i:j + 1]); i = j + 1; letztes = c; wort = ""
            continue
        if c == "`":
            j, offen = vorlage(i + 1)
            a.append(text[i:j]); zeile += text[i:j].count("\n")
            if offen:
                stapel.append(tiefe)
            i = j; letztes = "`"; wort = ""
            continue
        if c == "/" and (letztes == "" or letztes in _REGEX_NACH or letztes == "}" or wort in _REGEX_WORTE):
            j, klasse = i + 1, False
            while j < n:
                d = text[j]
                if d == "\\":
                    j += 2
                    continue
                if d == "\n":
                    break
                if d == "[":
                    klasse = True
                elif d == "]":
                    klasse = False
                elif d == "/" and not klasse:
                    break
                j += 1
            j += 1
            while j < n and (text[j].isalnum() or text[j] == "_"):
                j += 1
            a.append(text[i:j]); i = j; letztes = "/r"; wort = ""
            continue
        a.append(c)
        if c.isspace():
            luecke = True
        else:
            if c.isalnum() or c in "_$":
                wort = wort + c if (not luecke and letztes and (letztes.isalnum() or letztes in "_$")) else c
            else:
                wort = ""
            letztes = c
            luecke = False
        i += 1
    return _zeilen_aufraeumen("".join(a), kz)


def css_ohne(text):
    a, n, i, zeile, kz = [], len(text), 0, 0, set()
    while i < n:
        c = text[i]
        if c == "\n":
            zeile += 1
        if c in "'\"":
            j = i + 1
            while j < n and text[j] != c:
                j += 2 if text[j] == "\\" else 1
            a.append(text[i:j + 1]); i = j + 1
            continue
        if c == "/" and i + 1 < n and text[i + 1] == "*":
            j = text.find("*/", i + 2)
            j = n if j < 0 else j + 2
            umbr = text[i:j].count("\n")
            for z in range(zeile, zeile + umbr + 1):
                kz.add(z)
            a.append("\n" * umbr if umbr else " ")
            zeile += umbr; i = j
            continue
        a.append(c); i += 1
    return _zeilen_aufraeumen("".join(a), kz)


def html_ohne(text):

    import re
    raus, i, n = [], 0, len(text)
    muster = re.compile(r"<!--|<script\b[^>]*>|<style\b[^>]*>", re.I)
    while i < n:
        m = muster.search(text, i)
        if not m:
            raus.append(text[i:]); break
        raus.append(text[i:m.start()])
        if m.group(0) == "<!--":
            j = text.find("-->", m.end())
            j = n if j < 0 else j + 3
            i = j
            continue
        ende_tag = "</script>" if m.group(0).lower().startswith("<script") else "</style>"
        j = text.lower().find(ende_tag, m.end())
        j = n if j < 0 else j
        inhalt = text[m.end():j]
        raus.append(m.group(0))
        raus.append(js_ohne(inhalt) if ende_tag == "</script>" else css_ohne(inhalt))
        i = j
    ergebnis = "".join(raus)


    return re.sub(r"\n[ \t]*\n(?:[ \t]*\n)+", "\n\n", ergebnis)


def ohne_kommentare(text, endung):
    if endung == ".js":
        return js_ohne(text)
    if endung == ".css":
        return css_ohne(text)
    if endung in (".html", ".htm"):
        return html_ohne(text)
    return text
