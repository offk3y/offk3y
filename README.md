# OFFK3Y

**A messenger whose keys can live on a phone that never goes online.**

Messages are encrypted end to end. With an **OFFK3Y device** (an iPhone that stays offline for good), the keys never touch a device with internet access: data reaches the device only as QR codes on a screen and leaves it the same way.

*Deutsch weiter unten.*

## The parts – one name for each

| Colour | Name | What it is | Folder |
|---|---|---|---|
| 🔵 ice blue = online, anyone can download it | **OFFK3Y Courier** | The messenger. Two forms: | `kurier/` |
| | ├ **Courier app** | Android app, disguised as "Notes", connects over Tor, accepts only signed code | `kurier-android/` |
| | └ **Courier web** | Runs in the browser (iPhone, PC), loaded from the code house `https://offk3y.github.io/app/` | `kurier/web/` |
| 🟡 gold = offline, only on the OFFK3Y device | **OFFK3Y device** | An iPhone that never goes online. It holds the keys. | |
| | ├ **Codec** | Encrypts and decrypts messages, talks to the courier only through QR codes | `codec/` |
| | └ **Offline apps** | Wallet, PGP, notes, calendar, contacts, calculator, memos, documents, camera, vault | `offline-apps/` |
| ⚪ | **Online server** | Mailbox and messenger: stores and forwards ciphertext only | `kurier/*.py` |
| ⚪ | **Offline server** | Stays without network at the OFFK3Y team. Signs every courier release, issues ID cards and day codes, builds updates for the OFFK3Y device | `offline-server/` |
| ⚪ | **Handover computer** | Online computer that films the offline server's QR film and passes it to the online server. Holds no keys. Also runs the watchdog | `uebergabe/` |

Other terms you will meet: **Gold letter** (one-time QR code to activate an OFFK3Y device), **day code** (daily key package from the offline server), **ID card** (only couriers with an ID card from the offline server get onto the online server), **seal** (`kurier/web/siegel.txt`, the offline server's signature over every file).

## What you can check

- **The published code is exactly the delivered code**, only without comments. The online server strips comments from JavaScript, CSS and HTML with `kurier/kommentare.py` before delivery, and the offline server signs exactly that stripped form. For Python, comments and docstrings are removed and the build proves that the syntax tree is unchanged.
- **Every courier release is signed offline.** The seal covers the SHA-256 of every file. The courier app and courier web refuse any file that does not match.
- **The online server only carries ciphertext.** It cannot read messages. What it can see is listed in `THREAT_MODEL.md`.
- **The OFFK3Y device never goes online.** Updates and keys travel as QR films.

`THREAT_MODEL.md` says who can do what and where the limits are. `SECURITY.md` says how to report a finding.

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
| | └ **Kurier-Web** | Läuft im Browser (iPhone, PC), geladen aus dem Code-Haus `https://offk3y.github.io/app/` | `kurier/web/` |
| 🟡 Gold = offline, nur auf dem OFFK3Y-Gerät | **OFFK3Y-Gerät** | Ein iPhone, das nie online geht. Es hält die Schlüssel. | |
| | ├ **Codec** | Verschlüsselt und entschlüsselt Nachrichten, spricht mit dem Kurier nur über QR-Codes | `codec/` |
| | └ **Offline-Apps** | Wallet, PGP, Notizen, Kalender, Adressen, Rechner, Memos, Dokumente, Kamera, Tresor | `offline-apps/` |
| ⚪ | **Online-Server** | Briefkasten und Bote: speichert und leitet nur Verschlüsseltes weiter | `kurier/*.py` |
| ⚪ | **Offline-Server** | Steht ohne Netz beim OFFK3Y-Team. Unterschreibt jede Kurier-Fassung, stellt Ausweise und Tagescodes aus, baut Updates für das OFFK3Y-Gerät | `offline-server/` |
| ⚪ | **Übergabe-Rechner** | Online-Rechner, der den QR-Film des Offline-Servers abfilmt und an den Online-Server gibt. Hat keine Schlüssel. Auf ihm läuft auch der Wächter | `uebergabe/` |

Weitere Begriffe: **Goldbrief** (Einmal-QR-Code zum Freischalten eines OFFK3Y-Geräts), **Tagescode** (tägliches Schlüsselpaket vom Offline-Server), **Ausweis** (nur Kuriere mit Ausweis vom Offline-Server kommen auf den Online-Server), **Siegel** (`kurier/web/siegel.txt`, die Unterschrift des Offline-Servers über jede Datei).

### Was du prüfen kannst

- **Der veröffentlichte Code ist genau der ausgelieferte Code**, nur ohne Kommentare. Der Online-Server entfernt Kommentare aus JavaScript, CSS und HTML mit `kurier/kommentare.py`, und der Offline-Server unterschreibt genau diese Form. Bei Python werden Kommentare und Docstrings entfernt, der Bau beweist, dass der Syntaxbaum gleich bleibt.
- **Jede Kurier-Fassung ist offline unterschrieben.** Das Siegel deckt die SHA-256 jeder Datei. Kurier-App und Kurier-Web lehnen jede Datei ab, die nicht passt.
- **Der Online-Server trägt nur Verschlüsseltes.** Er kann keine Nachrichten lesen. Was er sehen kann, steht in `THREAT_MODEL.md`.
- **Das OFFK3Y-Gerät geht nie online.** Updates und Schlüssel kommen als QR-Filme.

`THREAT_MODEL.md` sagt, wer was kann und wo die Grenzen liegen (Deutsch unten in der Datei). `SECURITY.md` sagt, wie man einen Fund meldet.

### Lizenz

AGPL-3.0 (siehe `LICENSE`). Jeder darf den Code lesen, prüfen, ändern und weitergeben. Wer eine geänderte Fassung anderen anbietet, auch als Dienst über das Netz, muss seinen geänderten Code unter derselben Lizenz veröffentlichen. Fremde Bibliotheken behalten ihre eigenen Lizenzen.

Copyright © 2026 OFFK3Y-Team · offk3y@proton.me · Impressum: https://offk3y.de
