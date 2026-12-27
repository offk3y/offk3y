import os, json, sys, re
HIER = os.path.dirname(os.path.abspath(__file__))
QUELLE = os.path.join(HIER, "..", "app", "i18n_en.json")
ZIEL = os.path.join(HIER, "gemeinsam", "sperre_en.js")
APPS_EN = os.path.join(HIER, "apps_en.json")

AUS_CODEC = [
    "Schritt 1 von 3", "Schritt 2 von 3", "Schritt 3 von 3", "Dein Entsperr-Muster", "Muster festlegen", "Dein Kurz-Code", "Wichtig:",
    "Beim Öffnen liegt immer ein Fenster „Sitzung abgelaufen“ über der goldenen Wand. Das ist nur Tarnung – tippe deine zwei Kästchen einfach trotzdem.",
    "Kurz-Code festlegen", "Schließen", "Nichts gespeichert", "Neu beginnen", "Abbrechen",
    "Abgebrochen – tippe auf „Kurz-Code festlegen“, um es nochmal zu versuchen.", "Etwas ist schiefgelaufen. Bitte App neu öffnen.",
    "stark ✓", "zu kurz", "Prüfe …", "Muster festgelegt ✓", "Notfall-Muster festgelegt ✓",
    "Die beiden Muster waren verschieden – bitte nochmal von vorn.", "Wische zuerst dein AKTUELLES Muster.",
    "Das ist dein normales Muster – das Notfall-Muster muss anders sein. Bitte ein anderes wischen.",
    "Das ist dein Notfall-Muster – dein Muster muss anders sein. Bitte ein anderes wischen.",
    "Sitzung abgelaufen", "Aus Sicherheitsgründen wurde die Sitzung beendet. Bitte starte die App neu.", "Neu starten",
    "Kurz-Code festlegen (zum schnellen Wiederöffnen): tippe dein 1. geheimes Kästchen", "Tippe dein 1. geheimes Kästchen",
    "Tippe dein 2. geheimes Kästchen", "Zur Bestätigung: 1. Kästchen nochmal", "… und das 2. Kästchen", "Gespeichert ✓",
    "Stimmt nicht überein – nochmal von vorn", "Kästchen unter dem Fenster zählen nicht – nimm ein freies",
    "Kurz-Code festgelegt ✓", "Kurz-Code aus – nach dem Schließen gilt sofort wieder das Muster", "Muster geändert ✓", "Notfall-Muster aus",
    "Notfall-Muster ausschalten?", "Dann hast du nicht mehr die Möglichkeit, im Notfall die Inhalte unbemerkt zu löschen.", "Ausschalten",
    "Kurz-Code ausschalten?", "Dann musst du nach dem Sperren wieder das ganze Muster wischen.",
    "Muster ändern", "Kurz-Code", "Kurz-Code ändern", "Notfall-Muster",
    "Nach dem Verlassen kommst du mit deinem geheimen Kurz-Code wieder hinein, ohne das ganze Muster.",
]
AUS_CODEC_MUSTER = [
    "^Wische dein neues Muster über die goldene Wand – mindestens (\\d+) Kästchen, gern über den ganzen Bildschirm\\. Die schwarzen Stellen helfen dir, es wiederzufinden\\.$",
    "^Muster festgelegt ✓ \\((\\d+) Kästchen – (.+)\\)$",
    "^Mindestens (\\d+) Kästchen verbinden – du hattest (\\d+)\\. Nochmal!$",
    "^(\\d+) Kästchen – (.+)\\nZur Kontrolle dasselbe Muster nochmal wischen\\.$",
    "^Wische dein Notfall-Muster über die goldene Wand – mindestens (\\d+) Kästchen und anders als dein normales Muster\\.$",
    "^Nicht erkannt\\. Noch (\\d+) Versuche bis zur 2-Stunden-Sperre\\.$",
]
NEU = {
    "Du wischst dein Muster über die goldene Wand des Sperrbildschirms – jedes Kästchen zählt, gern über den ganzen Bildschirm. Mindestens 20 Kästchen, am besten mit vielen Richtungswechseln (6 oder mehr Striche). Die schwarzen Stellen in der Wand helfen dir, es wiederzufinden; hinter dem Logo zählt nichts. Merk dir dein Muster gut.":
        "You swipe your pattern across the golden wall of the lock screen – every box counts, feel free to use the whole screen. At least 20 boxes, ideally with many changes of direction (6 or more strokes). The black spots in the wall help you find it again; nothing behind the logo counts. Remember your pattern well.",
    "Ohne Schutz nutzen": "Use without protection",
    "Zum schnellen Wiederöffnen: Du tippst zwei geheime Kästchen auf der goldenen Wand – zweimal zur Bestätigung. Danach ist die App eingerichtet.":
        "For quick reopening: tap two secret squares on the golden wall – twice to confirm. Then the app is set up.",
    "Zum schnellen Wiederöffnen: Du tippst zwei geheime Kästchen auf der goldenen Wand – zweimal zur Bestätigung. Danach ist die App eingerichtet. Im Zugang-Fenster (Schriftzug oben gedrückt halten) kannst du den Kurz-Code später ausschalten.":
        "For quick reopening: tap two secret squares on the golden wall – twice to confirm. Then the app is set up. You can turn the short code off later in the access window (hold the title at the top).",
    "Dein Notfall-Muster": "Your emergency pattern",
    "Ein zweites Muster für den Notfall. Zwingt dich jemand, die App zu öffnen, wischst du es statt deines Musters – dann löscht die App still alle Einträge und öffnet sich leer.":
        "A second pattern for emergencies. If someone forces you to open the app, swipe it instead of your pattern – the app then silently deletes all entries and opens empty.",
    "Notfall-Muster festlegen": "Set emergency pattern",
    "Überspringen": "Skip",
    "Die Einrichtung ist abgebrochen. Du kannst die App jetzt schließen. Beim nächsten Öffnen beginnt sie wieder mit deinem Muster.":
        "Setup was cancelled. You can close the app now. Next time you open it, it starts again with your pattern.",
    "Zugang": "Access",
    "Schutz ausschalten": "Turn off protection",
    "Schutz ausschalten?": "Turn off protection?",
    "Dann öffnet diese App <b>ohne Code</b> – wer das entsperrte iPhone hat, kann alles darin sehen.":
        "This app will then open <b>without a code</b> – anyone holding the unlocked iPhone can see everything in it.",
    "Schutz ist aus. Einschalten: Schriftzug gedrückt halten.": "Protection is off. To turn it on: hold the title.",
    "Schutz einschalten": "Turn on protection",
    "Diese App hat": "This app has",
    "keinen Schutz": "no protection",
    ". Geschützt ist sie nur durch den Gerätecode – wer das entsperrte iPhone hat, sieht alles darin.":
        ". It is only protected by the device passcode – anyone holding the unlocked iPhone can see everything in it.",
    "Verlässt du die App, ist sie sofort wieder zu.": "If you leave the app, it locks again immediately.",
    "Update einspielen": "Install update",
    "Version": "Version",
    "per Film": "via film",
    "Update:": "Update:",
    "Kamera auf den App-Update-Film am Medion halten.": "Hold the camera to the app update film on the Medion.",
    "Kamera nicht erlaubt. Einstellungen → Apps → Safari → Kamera → „Erlauben“.": "Camera not allowed. Settings → Apps → Safari → Camera → “Allow”.",
    "Das ist kein App-Update-Film.": "This is not an app update film.",
    "Das ist kein App-Update.": "This is not an app update.",
    "Dieser Film ist für eine andere App.": "This film is for a different app.",
    "Diese Version ist schon installiert.": "This version is already installed.",
    "Update unvollständig – bitte den Film nochmal scannen.": "Update incomplete – please scan the film again.",
    "Update vollständig – wird geprüft …": "Update complete – checking …",
    "Dieses Update ist nicht echt – es wurde NICHT übernommen.": "This update is not genuine – it was NOT installed.",
    "Dieses Update passt nicht zu deiner Version – bitte am Medion das Voll-Update für diese App nehmen.": "This update does not match your version – please use the full update for this app on the Medion.",
    "Diese App kann noch keine Updates annehmen – sie muss einmal neu vom Medion geladen werden.": "This app cannot accept updates yet – it has to be loaded from the Medion once more.",
    "Neue Version installiert ✓ – die App startet neu": "New version installed ✓ – the app restarts",
    "Diese Version ist älter als die schon installierte – NICHT übernommen. Bitte am Medion ein neueres Update bauen.":
        "This version is older than the one already installed – NOT installed. Please build a newer update on the Medion.",
    "ÄLTERE Version läuft": "OLDER version running",
    "höchste": "highest",
    "Update": "Update",
    "ist nicht sauber gestartet.": "did not start cleanly.",
    "Achtung: Diese App läuft wieder in einer ÄLTEREN Version.": "Attention: this app is running an OLDER version again.",
    "Bitte am Medion ein NEUERES Update für diese App bauen und einspielen. Ältere Updates nimmt die App nicht mehr an.":
        "Please build a NEWER update for this app on the Medion and install it. The app no longer accepts older updates.",
    "Verstanden": "Got it",
    "Notfall-Muster neu festlegen": "Set emergency pattern again",
    "Dein Notfall-Muster wurde ausgeschaltet – es wird jetzt sicherer gespeichert. Bitte lege es neu fest. Bis dahin hat diese App kein Notfall-Muster.":
        "Your emergency pattern was turned off – it is now stored more securely. Please set it again. Until then this app has no emergency pattern.",
    "Jetzt festlegen": "Set now",
    "Speicher nicht lesbar – nichts ändern": "Storage not readable – change nothing",
    "Die gespeicherten Daten dieser App lassen sich gerade nicht lesen. Es wurde nichts gelöscht und nichts überschrieben. Schließ die App ganz und öffne sie neu. Bleibt diese Meldung, richte die App nicht neu ein – deine Daten sind noch da.":
        "This app's stored data cannot be read right now. Nothing was deleted and nothing was overwritten. Close the app completely and open it again. If this message stays, do not set the app up again – your data is still there.",
    "Nochmal versuchen": "Try again",
    "Dieses Gerät kann keinen Geräteschlüssel ablegen – ohne Schutz geht es hier nicht. Bitte ein Muster festlegen.":
        "This device cannot store a device key – using it without protection is not possible here. Please set a pattern.",
    "Daten verwerfen und neu einrichten": "Discard data and set up again",
    "Wirklich alle Daten verwerfen?": "Really discard all data?",
    "Alle Daten dieser App auf diesem Gerät werden endgültig gelöscht – auch ein per Film eingespieltes Update. Das lässt sich nicht rückgängig machen. Danach richtest du die App neu ein.":
        "All data of this app on this device will be deleted for good – including an update installed via film. This cannot be undone. Afterwards you set the app up again.",
    "Endgültig verwerfen": "Discard for good",
    "Diagnose": "Diagnostics",
    "Protokoll": "Log",
    "Protokoll leeren": "Clear log",
    "Nur Technik, Zeiten und Fehler – keine Inhalte. Nichts davon verlässt das Gerät.": "Only technical details, times and errors – no content. None of it leaves the device.",
    "Schlüssel des Geräts": "Device key",
    "in Ordnung": "OK",
    "antwortet nicht": "not responding",
    "Datensätze im Speicher": "Records in storage",
    "Speicher": "Storage",
    "Speicher dauerhaft": "Permanent storage",
    "Offline-Programm": "Offline program",
    "aktiv": "active",
    "nicht aktiv": "not active",
    "Vom Startbildschirm geöffnet": "Opened from home screen",
    "Bildschirm": "Screen",
    "ja": "yes",
    "nein": "no",
    "App gestartet": "App started",
    "Datei nicht geladen": "File not loaded",
    "Entsperrt": "Unlocked",
    "Verlassen": "Left",
    "Zurückgekommen": "Returned",
    "Fehler": "Error",
    "Leer": "Empty",
    "Der sichere Speicher dieses Geräts antwortet nicht": "The secure storage of this device is not responding",
    "Fehler: Der sichere Speicher dieses Geräts antwortet nicht": "Error: The secure storage of this device is not responding",
}
NEU_MUSTER = [
    {"de": "^(\\d+)-mal falsch – gesperrt bis (.+) Uhr\\. Danach noch (\\d+) Versuche, dann wird alles in der App gelöscht\\.$",
     "en": "Wrong $1 times – locked until $2. Then $3 more attempts, after that everything in the app is deleted."},
    {"de": "^Nicht erkannt\\. Noch (\\d+) Versuche – danach wird alles in der App gelöscht\\.$",
     "en": "Not recognised. $1 attempts left – after that everything in the app is deleted."},
    {"de": "^Nicht erkannt\\. Noch 1 Versuch – danach wird alles in der App gelöscht\\.$",
     "en": "Not recognised. 1 attempt left – after that everything in the app is deleted."},
    {"de": "^Nicht erkannt\\. Noch 1 Versuch bis zur 2-Stunden-Sperre\\.$",
     "en": "Not recognised. 1 attempt left before the 2-hour lock."},
]


def bauen():
    d = json.load(open(QUELLE, encoding="utf-8"))
    ex, mu = d.get("exakt", {}), {m["de"]: m["en"] for m in d.get("muster", [])}
    fehlt = [k for k in AUS_CODEC if k not in ex] + [m for m in AUS_CODEC_MUSTER if m not in mu]
    if fehlt:
        raise SystemExit("sperre_en_bauen.py: im Codec-Woerterbuch fehlt:\n  " + "\n  ".join(fehlt))
    exakt = {k: ex[k] for k in AUS_CODEC}
    exakt.update(NEU)
    muster = [{"de": m, "en": mu[m]} for m in AUS_CODEC_MUSTER] + NEU_MUSTER
    a = json.load(open(APPS_EN, encoding="utf-8"))
    for k, v in a["exakt"].items():
        if k not in exakt: exakt[k] = v
    vorhanden = {m["de"] for m in muster}
    for m in a["muster"]:
        re.compile(m["de"])
        if m.get("bsp") and not re.search(m["de"], m["bsp"]): raise SystemExit("apps_en.json: Muster passt nicht auf sein Beispiel: " + m["de"])
        if m["de"] not in vorhanden: muster.append({"de": m["de"], "en": m["en"]})
    with open(ZIEL, "w", encoding="utf-8", newline="\n") as f:
        f.write("/* Woerterbuch der Geraete-Apps Deutsch -> English (ERZEUGT von geraete_apps/sperre_en_bauen.py aus app/i18n_en.json + Zusaetzen + apps_en.json - nicht von Hand aendern) */\n")
        f.write("window.SPERRE_EN = " + json.dumps({"exakt": exakt, "muster": muster, "app": a.get("app", {})}, ensure_ascii=False) + ";\n")
    return len(exakt), len(muster)


if __name__ == "__main__":
    n, m = bauen()
    print("sperre_en.js:", n, "Texte,", m, "Muster")
