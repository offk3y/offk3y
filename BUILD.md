# Build and run / Bauen und starten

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
pip install cryptography
cd kurier
python kurier.py
```

`kurier.py` serves the courier, the website and the API. `tagescode.py` handles day codes, IDs, the key log and the return film to the offline server. The production server installs a release only after checking the offline signature over `kurier/web/siegel.txt`, which also covers the server programme (`kurier/web/_server/`). Without the environment variable `DATABASE_URL` (`postgresql://…`) it keeps everything in memory.

## Offline server (`offline-server/`)

Python 3 standard library only – on purpose, so the offline laptop needs no extra packages. `server.py` starts the local web interface (`oberflaeche/`), `tag_server.py` holds the logic, `tag_krypto.py` the cryptography, `eingangsschleuse.py` the input lock. The scripts in `einrichtung/` set the laptop up and check it against a checksum list before every start. It is meant to run on a laptop without any network.

## Android app (`kurier-android/`)

Gradle project (compile SDK 37, target SDK 35, build tools 37, Java 21, Gradle 9 – no wrapper included):

```
cd kurier-android
gradle assembleRelease
```

The app loads the courier over Tor from the onion address and checks every file against the signed list (`Siegel.java`, `SiegelKern.java`). Official releases are signed on the offline laptop; compare the certificate with the value in `README.md`:

```
apksigner verify --print-certs Notizen-A42.apk
```

**Reproducible build: not yet.** We have not yet shown that a build from this repository is bit-identical to the published APK. Until it is, the trust anchors are the app certificate above and the offline seal that the app checks for every courier file. Making the Android build reproducible is on our list.

## OFFK3Y device (`codec/`, `offline-apps/`)

Plain web apps for an offline iPhone. Updates reach the device only through the camera, as signed update films from the offline server (`codec/update.js` checks the signature and every file).

---

**Deutsch kurz:** Kurier, Codec und Offline-Apps brauchen keinen Bau-Schritt (fertiges HTML/CSS/JavaScript). Online-Server: Python + PostgreSQL. Offline-Server: nur Python-Standardbibliothek, ohne Netz. Android-App: Gradle (Compile-SDK 37, Ziel-SDK 35, Java 21), offizielle Fassungen offline signiert – ein bit-gleicher Nachbau ist noch nicht möglich und steht auf unserer Liste. Prüfen geht immer: `siegel_pruefen.py` und `tests/krypto_pruefen.py`.
