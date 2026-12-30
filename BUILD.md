# Build and run

*Deutsch weiter unten.*

Most of OFFK3Y needs **no build step**: the courier, the Codec and the offline apps are plain HTML, CSS and JavaScript, delivered exactly as they are in this repository (comments already removed). The servers are plain Python.

## Check a release (no build needed)

```
pip install cryptography
python siegel_pruefen.py
python tests/krypto_pruefen.py
```

## Courier web app (`kurier/web/`)

Any static web server works for a look at the interface, for example:

```
cd kurier/web
python -m http.server 8000
```

Messages need the online server (below). The live courier for browsers is served from `https://offk3y.github.io/app/`; its service worker accepts a release only if `siegel.txt` carries the offline server's signature and every file matches (`kurier/web/sw.js`).

## Online server (`kurier/`)

Python 3.11+ and PostgreSQL (for testing it also runs without a database, see below).

```
cd kurier
pip install -r requirements.txt
python kurier.py
```

`kurier.py` serves the courier, the website and the API. `tagescode.py` handles day codes, IDs, the key log and the return film to the offline server. The production server installs a release only after checking the offline signature over `kurier/web/siegel.txt`, which also covers the server programme (`kurier/web/_server/`). Without the environment variable `DATABASE_URL` (`postgresql://…`) it keeps everything in memory.

## Offline server (`offline-server/`)

Python 3 standard library only – on purpose, so the offline laptop needs no extra packages. `server.py` starts the local web interface (`oberflaeche/`), `tag_server.py` holds the logic, `tag_krypto.py` the cryptography, `eingangsschleuse.py` the input lock, `notfall_kopie.py` the encrypted emergency copy. The scripts in `einrichtung/` set the laptop up and check it against a checksum list before every start. It is meant to run on a laptop without any network.

## Android app (`kurier-android/`)

Gradle project (compile SDK 37, target SDK 35, build tools 37, Java 21, Gradle 9 – no wrapper included):

```
cd kurier-android
gradle assembleRelease
```

The app loads the courier over Tor from the onion address and checks every file against the signed list (`Siegel.java`, `SiegelKern.java`). Official releases are signed on the offline laptop; compare the certificate with the value in `README.md`:

```
apksigner verify --print-certs Notizen-A49.apk
```

**Reproducible build: not yet.** We have not yet shown that a build from this repository is bit-identical to the published APK. Until it is, the trust anchors are the app certificate above and the offline seal that the app checks for every courier file. Making the Android build reproducible is on our list.

## OFFK3Y device (`codec/`, `offline-apps/`)

Plain web apps for an offline iPhone. Updates reach the device only through the camera, as signed update films from the offline server (`codec/update.js` checks the signature and every file).

---

# Bauen und starten (Deutsch)

Das meiste an OFFK3Y braucht **keinen Bau-Schritt**: Kurier, Codec und Offline-Apps sind einfaches HTML, CSS und JavaScript und werden genau so ausgeliefert, wie sie in diesem Repository liegen (Kommentare sind schon entfernt). Die Server sind einfaches Python.

## Eine Fassung prüfen (ohne Bauen)

```
pip install cryptography
python siegel_pruefen.py
python tests/krypto_pruefen.py
```

## Kurier-Web (`kurier/web/`)

Um sich die Oberfläche anzusehen, reicht jeder einfache Webserver, zum Beispiel:

```
cd kurier/web
python -m http.server 8000
```

Für Nachrichten braucht es den Online-Server (siehe unten). Der echte Kurier für Browser kommt von `https://offk3y.github.io/app/`; sein Service Worker nimmt eine Fassung nur an, wenn `siegel.txt` die Unterschrift des Offline-Servers trägt und jede Datei passt (`kurier/web/sw.js`).

## Online-Server (`kurier/`)

Python 3.11 oder neuer und PostgreSQL (zum Ausprobieren läuft er auch ohne Datenbank, siehe unten).

```
cd kurier
pip install -r requirements.txt
python kurier.py
```

`kurier.py` liefert Kurier, Homepage und Schnittstelle aus. `tagescode.py` kümmert sich um Tagescodes, Ausweise, das Schlüssel-Logbuch und den Rückfilm zum Offline-Server. Der echte Server spielt eine Fassung erst ein, nachdem er die Offline-Unterschrift über `kurier/web/siegel.txt` geprüft hat; sie deckt auch das Server-Programm ab (`kurier/web/_server/`). Ohne die Umgebungsvariable `DATABASE_URL` (`postgresql://…`) hält er alles nur im Arbeitsspeicher.

## Offline-Server (`offline-server/`)

Nur die Standardbibliothek von Python 3 – mit Absicht, damit der Offline-Laptop keine Zusatzpakete braucht. `server.py` startet die örtliche Weboberfläche (`oberflaeche/`), `tag_server.py` enthält die Abläufe, `tag_krypto.py` die Kryptografie, `eingangsschleuse.py` die Eingangsschleuse, `notfall_kopie.py` die verschlüsselte Notfall-Kopie. Die Skripte in `einrichtung/` richten den Laptop ein und vergleichen ihn vor jedem Start mit einer Prüfsummenliste. Gedacht ist er für einen Laptop ganz ohne Netz.

## Android-App (`kurier-android/`)

Gradle-Projekt (Compile-SDK 37, Ziel-SDK 35, Build-Tools 37, Java 21, Gradle 9 – ein Gradle-Wrapper liegt nicht bei):

```
cd kurier-android
gradle assembleRelease
```

Die App lädt den Kurier über Tor von der Onion-Adresse und prüft jede Datei gegen die unterschriebene Liste (`Siegel.java`, `SiegelKern.java`). Offizielle Fassungen werden auf dem Offline-Laptop unterschrieben; vergleiche das Zertifikat mit dem Wert in `README.md`:

```
apksigner verify --print-certs Notizen-A49.apk
```

**Nachbaubar bis aufs Bit: noch nicht.** Wir haben noch nicht gezeigt, dass ein Bau aus diesem Repository bitgleich zur veröffentlichten APK ist. Bis dahin sind die Vertrauensanker das App-Zertifikat oben und das Offline-Siegel, gegen das die App jede Kurier-Datei prüft. Den Android-Bau nachbaubar zu machen steht auf unserer Liste.

## OFFK3Y-Gerät (`codec/`, `offline-apps/`)

Einfache Web-Apps für ein Offline-iPhone. Updates erreichen das Gerät nur über die Kamera, als unterschriebene Update-Filme vom Offline-Server (`codec/update.js` prüft die Unterschrift und jede Datei).
