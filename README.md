# OFFK3Y

[![pruefen](https://github.com/offk3y/offk3y/actions/workflows/pruefen.yml/badge.svg)](https://github.com/offk3y/offk3y/actions/workflows/pruefen.yml)

**A messenger whose keys can live on a phone that never goes online.**

Messages are encrypted end to end. With an **OFFK3Y device** (an iPhone that stays offline for good), the keys never touch a device with internet access: data reaches the device only as QR codes on a screen and leaves it the same way.

*Deutsch weiter unten.*

## The parts – one name for each

| Colour | Name | What it is | Folder |
|---|---|---|---|
| 🔵 ice blue = online, anyone can download it | **OFFK3Y Courier** | The messenger. Two forms: | `kurier/` |
| | ├ **Courier app** | Android app, disguised as "Notizen" (German for notes), connects over Tor, accepts only signed code | `kurier-android/` |
| | └ **Courier web** | Runs in the browser on the iPhone, loaded from the code house `https://offk3y.github.io/app/` | `kurier/web/` |
| 🟡 gold = offline, only on the OFFK3Y device | **OFFK3Y device** | An iPhone that never goes online. It holds the keys. | |
| | ├ **Codec** | Encrypts and decrypts messages, talks to the courier only through QR codes | `codec/` |
| | └ **Offline apps** | Wallet, PGP, notes, calendar, contacts, calculator, memos, documents, camera, vault, 2FA codes | `offline-apps/` |
| ⚪ | **Online server** | Mailbox and messenger: stores and forwards ciphertext only | `kurier/*.py` |
| ⚪ | **Offline server** | Stays without network at the OFFK3Y team. Signs every courier release, issues ID cards and day codes, builds updates for the OFFK3Y device | `offline-server/` |
| ⚪ | **Handover computer** | Online computer that films the offline server's QR film and passes it to the online server. Holds no keys. Also runs the watchdog | `uebergabe/` |

Other terms you will meet: **Gold letter** (a card with a hidden one-time QR code. The key on it is created offline, sent by post and scanned with the camera – it never travels over the internet. It gives the courier a second key, so messages between two contacts who both have a gold letter or an OFFK3Y device go in two envelopes. A level of protection between the courier alone and the OFFK3Y device), **day code** (daily key package from the offline server), **ID card** (only couriers with an ID card from the offline server get onto the online server), **seal** (`kurier/web/siegel.txt`, the offline server's signature over every file).

## What you can check

- **The published courier files are byte for byte the delivered files.** The online server strips comments from JavaScript, CSS and HTML with `kurier/kommentare.py` before delivery, and the offline server signs exactly that stripped form – `siegel_pruefen.py` recomputes every file. The server programme (Python) is signed with comments and published without them; the build proves that the syntax tree is unchanged.
- **Every courier release is signed offline.** The seal covers the SHA-256 of every file. The courier app and courier web refuse any file that does not match.
- **The online server only carries ciphertext.** It cannot read messages. What it can see is listed in `THREAT_MODEL.md`.
- **The OFFK3Y device never goes online.** Updates and keys travel as QR films.

`THREAT_MODEL.md` says who can do what and where the limits are. `SECURITY.md` says how to report a finding.

## Check it yourself

```
pip install cryptography
python siegel_pruefen.py
```

The script reads `kurier/web/siegel.txt`, checks the signature of the OFFK3Y offline server and recomputes the SHA-256 of every courier file. It also prints the **check number** of the release (for example `204B CA63 06BE 5130`). The offline server shows exactly this number before it signs, and the courier shows it in the menu under Info → "Echtheit prüfen" (it checks the signature and every loaded file itself). You can also point it at a downloaded copy of the courier: `python siegel_pruefen.py <folder>`.

| What | Value |
|---|---|
| Public key of the offline server (P-256, uncompressed, base64url) | `BMNRDhpmtGuA-IdfqRfDyZlI5jg6M-IUqLnIdpYR-1vE47nr3ROSIXg8IBSTR8Jb0o677lsjIulzV-3cTZjT_vY` |
| Signed message | `"OKKS2|" + sha256(file list) + "|" + release` (ECDSA P-256, SHA-256) |
| Android app certificate (SHA-256) | `C3:4B:57:A0:CD:8E:6E:AA:FE:67:DE:CA:70:9B:3E:1C:E9:32:69:D8:F5:87:41:AA:E3:EA:5A:40:6B:A4:2A:B8` |
| Onion address of the courier | `offk3sj2hhi7ptdfjopncmmatq25hz7oh7rao2xberbdydxerjt3bvqd.onion` |

Check the app certificate with `apksigner verify --print-certs Notizen-A50.apk` (Android SDK) or `keytool -printcert -jarfile Notizen-A50.apk`.

One commit per signed release: the history of this repository starts with the first public release (20 December 2026).

### More

- `DESIGN.md` – how messages, signatures and the optical channel work, and where in the code to look
- `BUILD.md` – how to run and build each part
- `CHANGELOG.md` – every signed release with its check number (also as git tags)
- `FILES.md` – files that appear twice (and why) and a German–English glossary

### Crypto tests

Message encryption on the phones uses the built-in WebCrypto of the browser, iOS and Android (AES-256-GCM, ECDH and ECDSA on P-256, HKDF), and ML-KEM from the open-source noble library. The offline server has no extra packages, so its signatures and day-code envelopes use our own P-256/HKDF code in plain Python (`offline-server/tag_krypto.py`). On the online server every step with a secret key runs through OpenSSL (`cryptography` package).

`python tests/krypto_pruefen.py` checks both copies of `tag_krypto.py` against all Wycheproof test vectors for ECDSA and ECDH on P-256 (Google's collection of known attacks and edge cases) and against OpenSSL with random keys (public keys, signatures both ways, ECDH, HKDF, tampering, no repeated nonce). The workflow `pruefen` runs it on every push, together with the seal check and a syntax check of every JavaScript file.

## Licence

AGPL-3.0 (see `LICENSE`). Anyone may read, check, change and share the code. Whoever offers a changed version to others, also as a service over the network, must publish their changed code under the same licence. Third-party libraries keep their own licences (the `LICENSE-*` files next to them and the headers in the files).

Copyright © 2026 OFFK3Y-Team · offk3y@proton.me · Legal notice: https://offk3y.de (Impressum)

---

## Deutsch

**Ein Messenger, dessen Schlüssel auf einem Handy liegen können, das nie online geht.**

Nachrichten sind Ende-zu-Ende verschlüsselt. Mit einem **OFFK3Y-Gerät** (ein iPhone, das für immer offline bleibt) berühren die Schlüssel nie ein Gerät mit Internet: Daten kommen nur als QR-Codes auf einem Bildschirm hinein und gehen genauso hinaus.

### Die Teile – ein Name für jedes

| Farbe | Name | Was es ist | Ordner |
|---|---|---|---|
| 🔵 Eisblau = online, für jeden herunterladbar | **OFFK3Y Kurier** | Der Messenger. Zwei Formen: | `kurier/` |
| | ├ **Kurier-App** | Android-App, getarnt als „Notizen“, verbindet über Tor, nimmt nur unterschriebenen Code an | `kurier-android/` |
| | └ **Kurier-Web** | Läuft im Browser auf dem iPhone, geladen aus dem Code-Haus `https://offk3y.github.io/app/` | `kurier/web/` |
| 🟡 Gold = offline, nur auf dem OFFK3Y-Gerät | **OFFK3Y-Gerät** | Ein iPhone, das nie online geht. Es hält die Schlüssel. | |
| | ├ **Codec** | Verschlüsselt und entschlüsselt Nachrichten, spricht mit dem Kurier nur über QR-Codes | `codec/` |
| | └ **Offline-Apps** | Wallet, PGP, Notizen, Kalender, Adressen, Rechner, Memos, Dokumente, Kamera, Tresor, 2FA-Codes | `offline-apps/` |
| ⚪ | **Online-Server** | Briefkasten und Bote: speichert und leitet nur Verschlüsseltes weiter | `kurier/*.py` |
| ⚪ | **Offline-Server** | Steht ohne Netz beim OFFK3Y-Team. Unterschreibt jede Kurier-Fassung, stellt Ausweise und Tagescodes aus, baut Updates für das OFFK3Y-Gerät | `offline-server/` |
| ⚪ | **Übergabe-Rechner** | Online-Rechner, der den QR-Film des Offline-Servers abfilmt und an den Online-Server gibt. Hat keine Schlüssel. Auf ihm läuft auch der Wächter | `uebergabe/` |

Weitere Begriffe: **Goldbrief** (Karte mit verdecktem Einmal-QR-Code. Der Schlüssel darauf wird offline erzeugt, per Post verschickt und mit der Kamera gescannt – er reist nie durchs Internet. Er gibt dem Kurier einen zweiten Schlüssel: Nachrichten zwischen zwei Kontakten, die beide einen Goldbrief oder ein OFFK3Y-Gerät haben, liegen in zwei Umschlägen. Die Schutzstufe zwischen dem Kurier allein und dem OFFK3Y-Gerät), **Tagescode** (tägliches Schlüsselpaket vom Offline-Server), **Ausweis** (nur Kuriere mit Ausweis vom Offline-Server kommen auf den Online-Server), **Siegel** (`kurier/web/siegel.txt`, die Unterschrift des Offline-Servers über jede Datei).

### Was du prüfen kannst

- **Die veröffentlichten Kurier-Dateien sind Byte für Byte die ausgelieferten.** Der Online-Server entfernt Kommentare aus JavaScript, CSS und HTML mit `kurier/kommentare.py`, und der Offline-Server unterschreibt genau diese Form – `siegel_pruefen.py` rechnet jede Datei nach. Das Server-Programm (Python) ist mit Kommentaren unterschrieben und hier ohne veröffentlicht; der Bau beweist, dass der Syntaxbaum gleich bleibt.
- **Jede Kurier-Fassung ist offline unterschrieben.** Das Siegel deckt die SHA-256 jeder Datei. Kurier-App und Kurier-Web lehnen jede Datei ab, die nicht passt.
- **Der Online-Server trägt nur Verschlüsseltes.** Er kann keine Nachrichten lesen. Was er sehen kann, steht in `THREAT_MODEL.md`.
- **Das OFFK3Y-Gerät geht nie online.** Updates und Schlüssel kommen als QR-Filme.

`THREAT_MODEL.md` sagt, wer was kann und wo die Grenzen liegen (Deutsch unten in der Datei). `SECURITY.md` sagt, wie man einen Fund meldet.

### So prüfst du selbst

```
pip install cryptography
python siegel_pruefen.py
```

Das Skript liest `kurier/web/siegel.txt`, prüft die Unterschrift des OFFK3Y-Offline-Servers und rechnet die SHA-256 jeder Kurier-Datei nach. Es zeigt auch die **Prüfnummer** der Fassung (zum Beispiel `204B CA63 06BE 5130`). Genau diese Nummer zeigt der Offline-Server vor dem Unterschreiben, und der Kurier zeigt sie im Menü unter Info → „Echtheit prüfen“ (er prüft die Unterschrift und jede geladene Datei selbst). Auch eine heruntergeladene Kopie des Kuriers lässt sich prüfen: `python siegel_pruefen.py <ordner>`.

Öffentlicher Schlüssel des Offline-Servers, App-Zertifikat und Onion-Adresse stehen in der Tabelle oben (englischer Teil).

Ein Commit je unterschriebener Fassung: Die Geschichte dieses Repos beginnt mit der ersten öffentlichen Fassung (20.12.2026).

### Mehr

- `DESIGN.md` – wie Nachrichten, Unterschriften und die optische Strecke arbeiten, und wo im Code
- `BUILD.md` – wie man jeden Teil startet und baut
- `CHANGELOG.md` – jede unterschriebene Fassung mit Prüfnummer (auch als Git-Tags)
- `FILES.md` – doppelte Dateien (und warum) und ein Wörterbuch Deutsch–Englisch

### Krypto-Tests

Die Nachrichten verschlüsseln die Handys mit der eingebauten WebCrypto von Browser, iOS und Android (AES-256-GCM, ECDH und ECDSA auf P-256, HKDF), dazu ML-KEM aus der offenen Bibliothek noble. Der Offline-Server hat keine Zusatzpakete; seine Unterschriften und Tagescode-Umschläge rechnet unser eigener P-256/HKDF-Code in reinem Python (`offline-server/tag_krypto.py`). Auf dem Online-Server läuft jeder Schritt mit einem geheimen Schlüssel über OpenSSL (Paket `cryptography`).

`python tests/krypto_pruefen.py` prüft beide Kopien von `tag_krypto.py` gegen alle Wycheproof-Testwerte für ECDSA und ECDH auf P-256 (Googles Sammlung bekannter Angriffe und Grenzfälle) und gegen OpenSSL mit Zufallsschlüsseln (öffentliche Schlüssel, Unterschriften in beide Richtungen, ECDH, HKDF, Manipulation, keine doppelte Zufallszahl). Der Ablauf `pruefen` lässt das bei jedem Push laufen, zusammen mit der Siegel-Prüfung und einer Syntaxprüfung jeder JavaScript-Datei.

### Lizenz

AGPL-3.0 (siehe `LICENSE`). Jeder darf den Code lesen, prüfen, ändern und weitergeben. Wer eine geänderte Fassung anderen anbietet, auch als Dienst über das Netz, muss seinen geänderten Code unter derselben Lizenz veröffentlichen. Fremde Bibliotheken behalten ihre eigenen Lizenzen.

Copyright © 2026 OFFK3Y-Team · offk3y@proton.me · Impressum: https://offk3y.de
