# How OFFK3Y works / So funktioniert OFFK3Y

This is a map of the system for reviewers: which part holds which key, which message goes where, and where in the code to look. It describes what the code does today; `THREAT_MODEL.md` describes what an attacker can and cannot do.

## The four parts

| Part | Where it runs | Holds |
|---|---|---|
| **OFFK3Y Kurier** (courier) – `kurier/web/` | Android app "Notizen" (`kurier-android/`, over Tor) or a browser (`offk3y.github.io/app`) | the courier's own keys; with an OFFK3Y device, only what the device hands over |
| **OFFK3Y device** – `codec/`, `offline-apps/` | an iPhone that never goes online | the Codec keys (encryption + signature), vault, offline apps |
| **Online server** – `kurier/*.py` | our own server | encrypted mailboxes only; can read no message |
| **Offline server** – `offline-server/` | a laptop without network | the signing keys: releases, IDs, day codes, key log |

Data between the offline server and the online side moves only optically – a screen and a camera. The offline server shows signed packages as a sequence of codes; a transfer computer (`uebergabe/`) films them and passes them on, and shows the online server's return film on its screen for the offline server's camera. Nothing between them is a cable or a radio link.

## Messages

### Courier to courier (`kurier/web/kurier.js`, `paketBauen` / `paketOeffnen`)
- Every courier has a static P-256 key pair (ECDH) and, every 7 days, a new **mailbox key** only for receiving. Private mailbox keys are deleted after 28 days.
- Per message: a fresh ephemeral key. Two ECDH results – ephemeral × recipient (mailbox key if known, else static) and sender static × recipient static – go through **HKDF-SHA256** (salt = ephemeral public key, info = both public keys and the mailbox key id) to an **AES-256-GCM** key.
- **Quantum-protected:** a secret from **ML-KEM-768** (`pq.js`, noble library) is mixed into the same HKDF input ("q2"/"q3" packets), so breaking the message needs both ECDH and ML-KEM broken.
- The sender's address, the media marks and all metadata the recipient needs travel **inside** the encrypted part. Letters are padded to fixed size steps.
- **Second envelope:** if both sides have an OFFK3Y device, every courier message gets an inner AES-GCM layer with a **day key** that the two devices derive (ECDH of their device keys). It reaches each courier only by camera from its own device, moves forward each day by an HMAC chain, and days older than 3 are forgotten.
- The online server stores packets in mailboxes and hands them out. It never has a key for them.

### Codec messages (`codec/app.js`, `verschluesseln` / `entschluesseln`)
- Written and read on the OFFK3Y device. Per message: a random content key; for each recipient it is wrapped with **AES-GCM** under a key from ECDH (ephemeral × recipient) + an **hour secret** of the device's day chain + **ML-KEM-768**. The sender signs with **ECDSA P-256**; the signing key lies in the encrypted vault.
- Messages can be read for 48 hours (the hour secrets are then gone).
- The device shows the result as QR codes; the courier only carries this ciphertext. The courier never sees the text.

## What the offline server signs

All signatures are ECDSA P-256 with the offline server's key (public key in `README.md`). Every message starts with a fixed label, so a signature for one purpose can never be reused for another.

| Label | What | Checked by |
|---|---|---|
| `OKKS2` | courier release: SHA-256 of `siegel.txt` + release number | Android app (`Siegel.java`), code house (`sw.js`), the courier itself (seal note), online server before installing, `siegel_pruefen.py` |
| `OKKA1` | courier ID: address + key + day | other couriers before they accept a contact request |
| `OKGA1` | device ID | courier and Codec |
| `OKLB1` | root of the **key log** (Merkle tree of every key ever certified per address, append-only) | each courier checks the path to its own entry |
| `OKVA1` | lists "lost" and "expired" devices | Codec (it only accepts signed lists) |
| `OKTN1`, others | day package blocks (each block signed on its own) | online server, courier, Codec |

**Day codes** (`offline-server/tag_krypto.py`, `umschlag_bauen`): each device gets a daily envelope with today's and yesterday's day key – key from ECDH (offline server × device) through HKDF, encrypted with an HMAC-SHA256 key stream, authenticated with an HMAC tag. Only that device can open it.

## What the online server sends back

- **Return film** (`rueck_verpacken`, label `BVR1`): events the offline server needs (new IDs, reports, the daily **trip recorder** report). Encrypted for the offline server (ECDH + HKDF + HMAC stream, HMAC tag). On the offline server a separate small process, the **input lock** (`eingangsschleuse.py`), checks every return film first: size, depth, a whitelist of 29 event kinds and their field formats. Anything else is dropped and counted.
- **Trip recorder**: once a day the online server reports which release it runs, the result of its self-check and how many requests it rejected (no IP addresses, no content). The offline server keeps 400 days and raises an alarm if the release was never signed or a report is missing.

## Where the code relies on its own cryptography

- Phones: only the platform's WebCrypto (AES-GCM, ECDH, ECDSA, HKDF, HMAC, SHA-256) and the noble ML-KEM library.
- Online server: every step with a secret key through OpenSSL (`cryptography`).
- Offline server: plain-Python P-256 and HKDF (`offline-server/tag_krypto.py`), because the laptop has no extra packages and no network. It is tested against all Wycheproof vectors and against OpenSSL (`tests/krypto_pruefen.py`).

---

## Deutsch – kurz

- **Kurier ↔ Kurier:** je Nachricht ein Einmal-Schlüssel, zwei ECDH, HKDF-SHA256 → AES-256-GCM; wöchentliche Briefkasten-Schlüssel (nach 28 Tagen gelöscht); quantengeschützt mit ML-KEM-768; Absender und Metadaten nur im verschlüsselten Teil; einheitliche Briefgrößen. Mit OFFK3Y-Gerät auf beiden Seiten: zweite innere Hülle mit einem Tagesschlüssel, den die Geräte rechnen (nur vorwärts, nach 3 Tagen vergessen).
- **Codec-Nachrichten:** geschrieben und gelesen auf dem Offline-Gerät, Inhaltsschlüssel je Empfänger verpackt (ECDH + Stunden-Geheimnis + ML-KEM-768, quantengeschützt), ECDSA-Unterschrift, 48 Stunden lesbar; der Kurier trägt nur den verschlüsselten QR-Inhalt.
- **Offline-Server:** unterschreibt Kurier-Fassungen (Siegel), Ausweise, das Schlüssel-Logbuch, die Listen „verloren/abgelaufen“ und jeden Block des Tagespakets; macht die Tagescodes. Verbindung zur Online-Seite nur optisch (Bildschirm → Kamera).
- **Online-Server:** nur verschlüsselte Fächer, täglicher Fahrtenschreiber-Bericht an den Offline-Server, dort zuerst durch die Eingangsschleuse.
