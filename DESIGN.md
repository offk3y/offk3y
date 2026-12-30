# How OFFK3Y works

*Deutsch weiter unten.*

This is a map of the system for reviewers: which part holds which key, which message goes where, and where in the code to look. It describes what the code does today; `THREAT_MODEL.md` describes what an attacker can and cannot do.

## The four parts

| Part | Where it runs | Holds |
|---|---|---|
| **OFFK3Y Kurier** (courier) – `kurier/web/` | Android app "Notizen" (`kurier-android/`, over Tor) or the iPhone browser (`offk3y.github.io/app`) | the courier's own keys; never the Codec keys |
| **OFFK3Y device** – `codec/`, `offline-apps/` | an iPhone that never goes online | the Codec keys (encryption + signature), vault, offline apps |
| **Online server** – `kurier/*.py` | our own server | encrypted mailboxes only; can read no message |
| **Offline server** – `offline-server/` | a laptop without network | the signing keys: releases, IDs, day codes, key log |

Data between the offline server and the online side moves only optically – a screen and a camera. The offline server shows signed packages as a sequence of codes; a handover computer (`uebergabe/`) films them and passes them on, and shows the online server's return film on its screen for the offline server's camera. Nothing between them is a cable or a radio link.

## Messages

### Courier to courier (`kurier/web/kurier.js`, `paketBauen` / `paketOeffnen`)
- Every courier has a static P-256 key pair (ECDH) and, every 7 days, a new **mailbox key** only for receiving. Private mailbox keys are deleted after 28 days.
- Per message: a fresh ephemeral key. Two ECDH results – ephemeral × recipient (mailbox key if known, else static) and sender static × recipient static – go through **HKDF-SHA256** (salt = ephemeral public key, info = both public keys and the mailbox key id) to an **AES-256-GCM** key.
- **Quantum-protected:** a secret from **ML-KEM-768** (`pq.js`, noble library) is mixed into the same HKDF input ("q2"/"q3" packets), so breaking the message needs both ECDH and ML-KEM broken.
- **Scanned in person:** the contact code shown on the screen carries a random 32-byte secret S that never travels over the network. The shown code changes every minute; S is accepted from the live camera only, for 10 minutes, and only for the first person who proves it (HMAC over both addresses and keys, inside the encrypted packet). Once both sides have proved it, the ML-KEM secret p is replaced by `HMAC(S, "OFFK3Y GS1 mix|" ‖ p)`. Sent invitations never contain S. Limit: whoever photographs the shown code in time knows S; the message is then protected as without S.
- The sender's address, the media marks and all metadata the recipient needs travel **inside** the encrypted part. Letters are padded to fixed size steps.
- **Second envelope:** if both sides have an OFFK3Y device or a gold letter, every courier message gets an inner AES-GCM layer with a **day key**. With an OFFK3Y device the device derives it (ECDH) and hands it to its own courier only by camera; with a gold letter the courier derives it from the gold letter key (ECDH + HKDF). The key moves forward each day by an HMAC chain, and days older than 3 are forgotten once the mailbox is empty. After the first messages, both couriers negotiate a second, independent **ML-KEM-768** secret inside this envelope and mix it into the day key (HMAC-SHA-256); both are then needed to open it.
- The online server stores packets in mailboxes and hands them out. It never has a key for them.

### Codec messages (`codec/app.js`, `verschluesseln` / `entschluesseln`)
- Written and read on the OFFK3Y device. Per message: a random content key; for each recipient it is wrapped with **AES-GCM** under a key from ECDH (ephemeral × recipient) + a **day secret** (one per day, the same on all devices) + **ML-KEM-768**. From Codec Build 461 on, the sender's own copy for the history uses a random secret of the day that never leaves the device instead of ML-KEM. The sender signs with **ECDSA P-256**; the signing key lies in the encrypted vault.
- Messages can be read for 48 hours (the day secrets are then deleted).
- The device shows the result as QR codes; the courier only carries this ciphertext. The courier never sees the text.

## What the offline server signs

All signatures are ECDSA P-256 with the offline server's key (public key in `README.md`). Every message starts with a fixed label, so a signature for one purpose can never be reused for another.

| Label | What | Checked by |
|---|---|---|
| `OKKS2` | courier release: SHA-256 of the file list in `siegel.txt` + release number | Android app (`Siegel.java`), code house (`sw.js`), the courier itself (seal note), online server before installing, `siegel_pruefen.py` |
| `OKKA1` | courier ID: address + key + day | other couriers before they accept a contact request |
| `OKGA1` | device ID | courier and Codec |
| `OKLB1` | root of the **key log** (Merkle tree of every key ever certified per address, append-only) | each courier checks the path to its own entry |
| `OKVA1` | lists "lost" and "expired" devices | Codec (it only accepts signed lists) |
| `OKMF1` | minimum version of the courier | the courier itself |
| `SBB2` | gold letter certificate: letter number + courier address | courier |
| `OKTN1`, others | day package blocks (each block signed on its own) | online server, courier, Codec |

**Day codes** (`offline-server/tag_krypto.py`, `umschlag_bauen`): each device gets a daily envelope with today's and yesterday's day key – key from ECDH (offline server × device) through HKDF, encrypted with an HMAC-SHA256 key stream, authenticated with an HMAC tag. Only that device can open it.

**Emergency copy** (`notfall_kopie.py`): one file with the vault (without the day keys) and the keys for the app signature, the onion address and the device management. Key = PBKDF2-HMAC-SHA256 of the admin password (600,000 rounds), separate sub-keys for encryption (HMAC-SHA256 key stream) and authentication (HMAC-SHA256). The offline server refuses drives that are used on online computers. The copy contains no user keys and no messages.

## What the online server sends back

- **Return film** (`rueck_verpacken`, label `BVR1`): events the offline server needs (new IDs, reports, the daily **trip recorder** report). Encrypted for the offline server (ECDH + HKDF + HMAC stream, HMAC tag). On the offline server a separate small process, the **input lock** (`eingangsschleuse.py`), checks every return film first: size, depth, a whitelist of 34 event kinds and their field formats. Anything else is dropped and counted.
- **Trip recorder**: once a day the online server reports which release it runs, the result of its self-check and how many requests it rejected (no IP addresses, no content). The offline server keeps 400 days and raises an alarm if the release was never signed or a report is missing.

## Where the code relies on its own cryptography

- Phones: only the platform's WebCrypto (AES-GCM, ECDH, ECDSA, HKDF, HMAC, SHA-256) and the noble ML-KEM library.
- Online server: every step with a secret key through OpenSSL (`cryptography`).
- Offline server: plain-Python P-256 and HKDF (`offline-server/tag_krypto.py`), because the laptop has no extra packages and no network. It is tested against all Wycheproof vectors and against OpenSSL (`tests/krypto_pruefen.py`).

---

# So funktioniert OFFK3Y (Deutsch)

Das ist eine Landkarte des Systems für Prüfer: welcher Teil welchen Schlüssel hat, welche Nachricht welchen Weg geht und wo im Code man nachsieht. Beschrieben ist, was der Code heute tut; was ein Angreifer kann und nicht kann, steht in `THREAT_MODEL.md`.

## Die vier Teile

| Teil | Wo er läuft | Was er hat |
|---|---|---|
| **OFFK3Y Kurier** – `kurier/web/` | Android-App „Notizen“ (`kurier-android/`, über Tor) oder iPhone-Browser (`offk3y.github.io/app`) | die eigenen Schlüssel des Kuriers; nie die Schlüssel des Codecs |
| **OFFK3Y-Gerät** – `codec/`, `offline-apps/` | ein iPhone, das nie online geht | die Schlüssel des Codecs (Verschlüsseln + Unterschreiben), Tresor, Offline-Apps |
| **Online-Server** – `kurier/*.py` | unser eigener Server | nur verschlüsselte Postfächer; kann keine Nachricht lesen |
| **Offline-Server** – `offline-server/` | ein Laptop ohne Netz | die Schlüssel zum Unterschreiben: Fassungen, Ausweise, Tagescodes, Schlüssel-Logbuch |

Zwischen dem Offline-Server und der Online-Seite laufen Daten nur optisch – Bildschirm und Kamera. Der Offline-Server zeigt unterschriebene Pakete als Folge von Codes; ein Übergabe-Rechner (`uebergabe/`) filmt sie ab und gibt sie weiter. Den Rückfilm des Online-Servers zeigt er auf seinem Bildschirm für die Kamera des Offline-Servers. Dazwischen gibt es weder Kabel noch Funk.

## Nachrichten

### Von Kurier zu Kurier (`kurier/web/kurier.js`, `paketBauen` / `paketOeffnen`)
- Jeder Kurier hat ein festes P-256-Schlüsselpaar (ECDH) und alle 7 Tage einen neuen **Briefkasten-Schlüssel** nur zum Empfangen. Private Briefkasten-Schlüssel werden nach 28 Tagen gelöscht.
- Je Nachricht: ein frischer Einmal-Schlüssel. Zwei ECDH-Ergebnisse – Einmal-Schlüssel × Empfänger (Briefkasten-Schlüssel, falls bekannt, sonst der feste) und fester Schlüssel des Absenders × fester Schlüssel des Empfängers – gehen durch **HKDF-SHA256** (Salz = öffentlicher Einmal-Schlüssel, Info = beide öffentlichen Schlüssel und die Kennung des Briefkasten-Schlüssels) und ergeben einen **AES-256-GCM**-Schlüssel.
- **Quantengeschützt:** In dieselbe HKDF-Eingabe geht ein Geheimnis aus **ML-KEM-768** ein (`pq.js`, noble-Bibliothek; Pakete „q2“/„q3“). Wer die Nachricht knacken will, muss also ECDH und ML-KEM brechen.
- **Persönlich gescannt:** Der auf dem Bildschirm gezeigte Kontakt-Code trägt ein zufälliges 32-Byte-Geheimnis S, das nie übers Netz geht. Der gezeigte Code wechselt jede Minute; S wird nur direkt von der Kamera angenommen, 10 Minuten lang und nur vom Ersten, der es nachweist (HMAC über beide Adressen und Schlüssel, im verschlüsselten Paket). Haben beide es nachgewiesen, tritt `HMAC(S, "OFFK3Y GS1 mix|" ‖ p)` an die Stelle des ML-KEM-Geheimnisses p. Verschickte Einladungen enthalten S nie. Grenze: Wer den gezeigten Code rechtzeitig abfotografiert, kennt S; die Nachricht ist dann so geschützt wie ohne S.
- Die Adresse des Absenders, die Medien-Marken und alle Angaben, die der Empfänger braucht, reisen **im** verschlüsselten Teil. Briefe werden auf feste Größenstufen aufgefüllt.
- **Zweite Hülle:** Haben beide Seiten ein OFFK3Y-Gerät oder einen Goldbrief, bekommt jede Kurier-Nachricht innen eine zweite AES-GCM-Schicht mit einem **Tagesschlüssel**. Mit OFFK3Y-Gerät rechnet ihn das Gerät aus (ECDH) und gibt ihn nur per Kamera an den eigenen Kurier; mit Goldbrief leitet ihn der Kurier aus dem Goldbrief-Schlüssel ab (ECDH + HKDF). Der Schlüssel dreht sich jeden Tag über eine HMAC-Kette weiter, Tage, die älter als 3 Tage sind, werden vergessen, sobald der Briefkasten leer ist. Nach den ersten Nachrichten handeln beide Kuriere innerhalb dieses Umschlags ein zweites, unabhängiges **ML-KEM-768**-Geheimnis aus und mischen es in den Tagesschlüssel (HMAC-SHA-256); zum Öffnen braucht es dann beides.
- Der Online-Server legt Pakete in Postfächer und gibt sie heraus. Einen Schlüssel dafür hat er nie.

### Codec-Nachrichten (`codec/app.js`, `verschluesseln` / `entschluesseln`)
- Geschrieben und gelesen werden sie auf dem OFFK3Y-Gerät. Je Nachricht ein zufälliger Inhaltsschlüssel; für jeden Empfänger wird er mit **AES-GCM** verpackt, unter einem Schlüssel aus ECDH (Einmal-Schlüssel × Empfänger) + einem **Tages-Geheimnis** (eins je Tag, auf allen Geräten gleich) + **ML-KEM-768**. Ab Codec Build 461 nutzt die eigene Kopie der Absenderin für den Verlauf statt ML-KEM ein zufälliges Geheimnis des Tages, das das Gerät nie verlässt. Der Absender unterschreibt mit **ECDSA P-256**; der Schlüssel dafür liegt im verschlüsselten Tresor.
- Nachrichten sind 48 Stunden lesbar (danach sind die Tages-Geheimnisse gelöscht).
- Das Gerät zeigt das Ergebnis als QR-Codes; der Kurier trägt nur diesen verschlüsselten Inhalt. Den Text sieht der Kurier nie.

## Was der Offline-Server unterschreibt

Alle Unterschriften sind ECDSA P-256 mit dem Schlüssel des Offline-Servers (der öffentliche Teil steht in `README.md`). Jede Nachricht beginnt mit einer festen Marke. So lässt sich eine Unterschrift nie für einen anderen Zweck wiederverwenden.

| Marke | Was | Wer prüft |
|---|---|---|
| `OKKS2` | Kurier-Fassung: SHA-256 der Dateiliste in `siegel.txt` + Fassungsnummer | Android-App (`Siegel.java`), Code-Haus (`sw.js`), der Kurier selbst (Siegel-Note), der Online-Server vor dem Einspielen, `siegel_pruefen.py` |
| `OKKA1` | Kurier-Ausweis: Adresse + Schlüssel + Tag | andere Kuriere, bevor sie eine Kontaktanfrage annehmen |
| `OKGA1` | Geräte-Ausweis | Kurier und Codec |
| `OKLB1` | Wurzel des **Schlüssel-Logbuchs** (Merkle-Baum aller je beglaubigten Schlüssel je Adresse, wächst nur) | jeder Kurier prüft den Pfad zu seinem eigenen Eintrag |
| `OKVA1` | Listen der „verlorenen“ und „abgelaufenen“ Geräte | Codec (er nimmt nur unterschriebene Listen an) |
| `OKMF1` | Mindest-Fassung des Kuriers | der Kurier selbst |
| `SBB2` | Goldbrief-Schein: Briefnummer + Kurier-Adresse | Kurier |
| `OKTN1` und weitere | Blöcke des Tagespakets (jeder Block einzeln unterschrieben) | Online-Server, Kurier, Codec |

**Tagescodes** (`offline-server/tag_krypto.py`, `umschlag_bauen`): Jedes Gerät bekommt täglich einen Umschlag mit dem Tagesschlüssel von heute und gestern. Der Schlüssel dafür kommt aus ECDH (Offline-Server × Gerät) über HKDF, verschlüsselt wird mit einem HMAC-SHA256-Schlüsselstrom, gesichert mit einem HMAC-Prüfwert. Öffnen kann ihn nur dieses eine Gerät.

**Notfall-Kopie** (`notfall_kopie.py`): eine Datei mit dem Tresor (ohne die Tagesschlüssel) und den Schlüsseln für App-Signatur, Onion-Adresse und Geräteverwaltung. Schlüssel = PBKDF2-HMAC-SHA256 aus dem Admin-Passwort (600.000 Runden), getrennte Unterschlüssel für Verschlüsselung (HMAC-SHA256-Schlüsselstrom) und Echtheit (HMAC-SHA256). Laufwerke, die an Online-Rechnern benutzt werden, lehnt der Offline-Server ab. Die Kopie enthält keine Schlüssel der Nutzer und keine Nachrichten.

## Was der Online-Server zurückschickt

- **Rückfilm** (`rueck_verpacken`, Marke `BVR1`): Ereignisse, die der Offline-Server braucht (neue Ausweise, Meldungen, der tägliche Bericht für den **Fahrtenschreiber**). Verschlüsselt für den Offline-Server (ECDH + HKDF + HMAC-Schlüsselstrom, HMAC-Prüfwert). Auf dem Offline-Server prüft zuerst ein eigener kleiner Prozess, die **Eingangsschleuse** (`eingangsschleuse.py`), jeden Rückfilm: Größe, Verschachtelung, eine feste Liste von 34 erlaubten Ereignis-Arten und deren Feldformate. Alles andere wird verworfen und gezählt.
- **Fahrtenschreiber:** Einmal am Tag meldet der Online-Server, welche Fassung er ausführt, das Ergebnis seiner Selbstprüfung und wie viele Anfragen er abgewiesen hat (keine IP-Adressen, keine Inhalte). Der Offline-Server hebt die Berichte 400 Tage auf und schlägt Alarm, wenn die Fassung nie unterschrieben wurde oder ein Bericht fehlt.

## Wo der Code eigene Kryptografie nutzt

- Handys: nur die WebCrypto des Systems (AES-GCM, ECDH, ECDSA, HKDF, HMAC, SHA-256) und die ML-KEM-Bibliothek noble.
- Online-Server: jeder Schritt mit einem geheimen Schlüssel über OpenSSL (`cryptography`).
- Offline-Server: P-256 und HKDF in reinem Python (`offline-server/tag_krypto.py`), weil der Laptop keine Zusatzpakete und kein Netz hat. Geprüft gegen alle Wycheproof-Testwerte und gegen OpenSSL (`tests/krypto_pruefen.py`).
