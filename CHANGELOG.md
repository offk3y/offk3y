# Changelog

*Deutsch weiter unten.*

One entry per signed release. The **check number** is the first 16 hex digits of `SHA-256("OKKS2|" + sha256(file list) + "|" + release)` – the offline server shows it before it signs, the courier shows it under Menu → Info → "Echtheit prüfen", and `python siegel_pruefen.py` recomputes it. Each release has a git tag with the same name.

| Release (tag) | Date | Courier | Codec | Check number |
|---|---|---|---|---|
| `v1798669310` | 2026-12-30 | V 1.140.26.K | Build 460 | `527E BB50 EE01 0E39` |
| `v1798654384` | 2026-12-30 | V 1.139.26.K | Build 460 | `04CA 8309 278A 5F37` |
| `v1798645263` | 2026-12-30 | V 1.138.26.K | Build 460 | `BE83 7856 3518 0F53` |
| `v1798634229` | 2026-12-30 | V 1.137.26.K | Build 460 | `AF98 E0AB 511E B608` |
| `v1798590784` | 2026-12-30 | V 1.136.26.K | Build 460 | `CCCA 4858 3A46 878B` |
| `v1798485442` | 2026-12-28 | V 1.135.26.K | Build 460 | `3B11 3630 F005 E546` |
| `v1798391352` | 2026-12-27 | V 1.134.26.K | Build 460 | `0853 358A 0363 C67E` |
| v1798389785 ² | 2026-12-27 | V 1.133.26.K | Build 460 | `6237 B8DC 30C4 C10F` |
| v1798386196 ² | 2026-12-27 | V 1.131.26.K | Build 460 | `A114 B42F BB69 BC68` |
| v1798384068 ² | 2026-12-27 | V 1.130.26.K | Build 460 | `B8CD 0B12 EDCC 2CA1` |
| v1798382245 ² | 2026-12-27 | V 1.129.26.K | Build 460 | `24D5 475F 7B1C 554B` |
| v1798375748 ² | 2026-12-27 | V 1.128.26.K | Build 459 | `827C 6D71 A4F6 8ADC` |
| `v1798370125` | 2026-12-27 | V 1.127.26.K | Build 459 | `18FA 16D4 7AEC C641` |
| v1798369016 ¹ | 2026-12-27 | V 1.126.26.K | Build 458 | `43A1 ED75 E67D 576C` |
| v1798285339 ¹ | 2026-12-26 | V 1.125.26.K | Build 458 | `5168 E61B F805 E640` |
| v1798284409 ¹ | 2026-12-26 | V 1.124.26.K | Build 458 | `137E 1E69 D000 A974` |
| v1798122698 ¹ | 2026-12-24 | V 1.123.26.K | Build 458 | `C63B AB0C 85C7 669D` |
| `v1797814707` | 2026-12-21 | V 1.122.26.K | Build 458 | `041C C0E4 5190 3957` |
| `v1797811910` | 2026-12-21 | V 1.122.26.K | Build 458 | `8CDB 4385 5101 E3FF` |
| `v1797810171` | 2026-12-21 | V 1.121.26.K | Build 458 | `0651 00E0 D74D FDF4` |
| `v1797805521` | 2026-12-20 | V 1.121.26.K | Build 457 | `204B CA63 06BE 5130` |
| `v1797727744` | 2026-12-20 | V 1.119.26.K | Build 457 | `6D5F BEB9 FA60 F8C2` |

¹ Live version without a tag of its own here: the source was published together with `v1798370125`.

² Live version without a tag of its own here: the source was published together with `v1798391352`. V 1.132 was never released; its changes are part of V 1.133. The Android source in `kurier-android/` belongs to the current download, app A50.

## v1798669310 – 2026-12-30

- **Scanned in person, now visible.** One of the two scans the other's code; the other phone confirms by itself. Until then the contact shows "Scanned – waiting for the other side", afterwards "Scanned in person", which replaces "Verified in person". The waiting phone asks again by itself if the confirmation got lost.
- **Message details: own line "Scanned in person".** It shows for each message whether the secret from scanning is part of its key; in groups only if that holds for every recipient. Older messages have no such line, because this was not recorded.
- **New phone:** contacts scanned in person are now also moved to a new phone only after you agree.
- **Fixed: contacts could not be reconnected.** If two people had already negotiated the post-quantum secret and one of them no longer had the contact, scanning again never led to a question there: the request was locked with the old secret. A request now starts fresh. V 1.139 is affected; when it first appeared was not checked.
- **Post-quantum exchange right after scanning,** without anyone having to write first.
- **Android app A50:** Tor connections that get stuck while starting are closed after a few seconds and set up again. Not measured: mobile data, very slow networks.

## v1798654384 – 2026-12-30

- **Courier (Android app):** the "Always connected" switch is gone. It hardly saves any battery any more, and with it off, messages could arrive up to 15 minutes late. Anyone who had it off is switched back on at the next start.

## v1798645263 – 2026-12-30
- **Second envelope: post-quantum.** The inner envelope with the day key (OFFK3Y device or gold letter on both sides) now gets its own ML-KEM-768 secret, negotiated inside that envelope and independent of the outer one. It takes effect after a few messages back and forth (`DESIGN.md`).
- **Uploads no longer name the sender.** Large files are now stored with one-time tokens signed blindly by the online server, instead of the mailbox secret. The server can check a token but cannot tell whom it was issued to. Limit: whoever uses the iPhone browser without Tor still shows the server their IP address.
- **Sending and collecting use separate connections.**
- **Invitations expire for good.** An invitation code without a valid one-time number, or one already used, no longer leads to a question; the other side is told that the code is no longer valid.
- **Fixed: messages lost after more than 3 days offline.** With an OFFK3Y device or gold letter, old day keys were deleted shortly after the start, before waiting messages had been collected; those could stay unreadable. Old keys are now deleted once the mailbox is empty, at the latest after 500 rounds. Affected versions up to V 1.137.
- **Fixed:** scanning a contact again while a request was still open did not send a new request.

## v1798634229 – 2026-12-30
- **Fixed: WebRTC detours through frames.** On the iPhone, foreign code inside the courier could still open a WebRTC connection through embedded frames and reveal the IP address. Frames are now blocked by policy (`frame-src 'none'`) and in `boot.js`.
- **Fixed: disguised voice.** With "always disguise my voice" switched on, the "New message" window still sent the real voice; it also did so when the disguise failed. Now nothing is sent without the disguise, and the app says so.
- Known limits: the server can still link an uploaded large file to the sender's mailbox; sending and collecting can share one connection; an old invitation can still be used to ask for a contact (the inviter is always asked). A fix for these three is in preparation.

## v1798590784 – 2026-12-30
- **Fixed: no mail after the emergency code.** After the emergency code the courier could send but never collected messages again, so contacts could not be reconnected. Affected V 1.116 to V 1.135; an affected phone recovers with this update.
- **Fixed: location in videos.** Location and device data were only marked as unused and could still be read in the file. They are now overwritten; tracks other than picture and sound are removed.
- Photos, voice messages and videos are padded to fixed sizes before encryption.
- Android app A49 is the current download: connections only to onion addresses, UDP blocked for the whole app (WebRTC cannot reveal the IP address), faster ringing after the phone was offline.
- Known limits: the server can still link an uploaded large file to the sender's mailbox; in the browser on the iPhone, WebRTC is switched off for our own code only.

## v1798485442 – 2026-12-28
- **Courier on the iPhone: split vault key.** Half of the key to the stored chats now lies on the online server. Before every release the server checks in the code house that our signed `sw.js` is there; a foreign file locks all iPhone halves (`tagescode.py`, `tresor.js`, `kammer.js`). Once closed, chats on the iPhone only open with internet access. Limits: `THREAT_MODEL.md`, limit 2.
- Online server: daily limit for new sign-ups.
- Website: a form to withdraw from a contract; the technology page names the limits of the code house.

## v1798391352 – 2026-12-27
- Android app A45 is the current download. Technology page: the courier's key is either inside the phone's secure hardware or encrypted with a key from it.
- Repository, added after the tag: source of the 2FA app (`offline-apps/codes/`).

## v1798389785 – 2026-12-27
- **Android app A45** (`Kammer.java`): the app measures where Android really keeps a new courier key. On some phones the ECDH key ends up in software only, without a warning; there the key is now stored encrypted with an AES key from the secure hardware (measured on three phones from 2018 to 2025). For a calculation such a key has to be opened in the app's memory; it is now dropped half a second after the last calculation. With A44 copies stayed in memory while the app was running. Limit: a static courier key that was created new with A44 on such a phone stays in software; mailbox keys are replaced at once.
- Courier: the lock page on a PC appears at once, and an older version still open there switches over by itself.
- Website: the courier described as an everyday messenger of its own.

## v1798386196 – 2026-12-27
- Courier: runs on phones only (Android app, iPhone browser). A PC browser stores the key readable in its files, so the courier no longer starts there, and the online server rejects such requests. Whoever modifies the program can get around this for themselves.

## v1798384068 – 2026-12-27
- Courier: **secret from scanning in person.** The contact code on the screen carries a random secret that never travels over the network and is mixed into the message key (see `DESIGN.md`).
- Android app A44 as download.

## v1798382245 – 2026-12-27
- Courier: chats are always stored encrypted, also without a short code. **Android app A44**: the courier's private key moves from the browser storage, where it was readable in the app's files, into the Android Keystore or is encrypted with it (`Kammer.java`, `kammer.js`). Old readable remains are cleared once (`umraeumen.js`).
- Courier + online server: **delivery receipt** between the couriers; a message that did not arrive is sent again automatically.
- Offline server: the minimum version of the courier (block `MINF`, `"OKMF1"`) and the certificate that ties a gold letter to one courier address (block `BSCH`, `"SBB2|"`) are now signed offline. Before, the key for the gold letter certificate was on the online server.
- Codec Build 460: accepts the block list only with the offline server's signature; Codec and offline apps never save anything without the device key. Offline apps: a diagnosis page, stored encrypted.

## v1798375748 – 2026-12-27
- Courier: the badge of a group shows the lowest protection level among its members, and the member list shows each member's badge.

## v1798370125 – 2026-12-27
- Courier: the hints "messages are being fetched" and "secure connection is being established" are never shown at the same time.
- Codec Build 459: no gap in the ML-KEM protection while the key changes – the previous key stays in use until the contact has confirmed the new one.
- Offline server: **emergency copy** (`notfall_kopie.py`, `oberflaeche/notfall.js`). One encrypted file with the vault (without the day keys) and the keys for the app signature, the onion address and the device management, for a drive that never touches an online computer. It is read back and opened after writing, before older copies are removed. A new offline laptop can be restored from it.

## v1798369016 – 2026-12-27
- Courier: messages are fetched sooner after opening the app, with a visible hint. Two causes of lost messages fixed: fetched messages are now stored before they are processed, and an outdated session copy can no longer overwrite the vault.

## v1798285339 – 2026-12-26
- Courier: the notes camouflage no longer asks for the door code twice after the short code.

## v1798284409 – 2026-12-26
- Courier + online server: **ring line** – the phone keeps one connection open and is told at once that something is waiting (no sender, no content). iPhone notifications stay registered. The screen is redrawn less often while idle.

## v1798122698 – 2026-12-24
- Courier: the same ML-KEM key change without a gap as in Codec Build 459. Online server: website videos come from our own server, no third-party network any more.

## v1797814707 – 2026-12-21
- Website only: corrected after a content review – Android 10 or later, iOS 16.4 or later, current app checksum on the technology page, ML-KEM listed, "how to check" with the check number, legal texts also in English (the German version stays binding).

## v1797811910 – 2026-12-21
- Courier: **seal note** under Menu → Info → "Echtheit prüfen". The courier fetches the signed file list (`/api/siegel`), checks the offline server's signature itself and recomputes the SHA-256 of every file it has loaded, then shows the check number.

## v1797810171 – 2026-12-21
- Online server: every step with a secret key (key generation, ECDH, ECDSA signature) now runs through OpenSSL (`cryptography`). The plain-Python code remains for the offline server.
- Offline server + Codec Build 458: the lists "lost" and "expired" (contacts the Codec must not write to) are signed by the offline server (block `TDVA`, `"OKVA1"`). The Codec only accepts signed lists; before, a changed courier could have marked contacts as lost.
- Repository: `siegel_pruefen.py`, `tests/krypto_pruefen.py` (Wycheproof + OpenSSL comparison), workflow `pruefen`. Courier files are now byte for byte the delivered files (line endings were CRLF before).

## v1797805521 – 2026-12-20
- Courier: "Echtheit prüfen" as a fold-out info line with the source code address; no automatic first contact for new members any more (and the related exception for the admin courier is gone).
- Offline server: **input lock** (`eingangsschleuse.py` – every return film is checked by a separate small process against a whitelist of 29 kinds, size, depth and time limits before anything else reads it), **trip recorder** (the online server sends a daily report – release, self-check, rejected requests – that the offline server keeps for 400 days and compares with what it signed), **key log** (a Merkle tree of every key the offline server ever certified per address, signed root in the day package; each courier checks its own entry).

## v1797727744 – 2026-12-20
- First public release (AGPL-3.0).

---

# Änderungsliste (Deutsch)

Ein Eintrag je unterschriebener Fassung. Die **Prüfnummer** sind die ersten 16 Hex-Stellen von `SHA-256("OKKS2|" + sha256(Dateiliste) + "|" + Fassung)`. Der Offline-Server zeigt sie vor dem Unterschreiben, der Kurier unter Menü → Info → „Echtheit prüfen“, und `python siegel_pruefen.py` rechnet sie nach. Jede Fassung hat ein Git-Tag mit demselben Namen.

| Fassung (Tag) | Datum | Kurier | Codec | Prüfnummer |
|---|---|---|---|---|
| `v1798669310` | 30.12.2026 | V 1.140.26.K | Build 460 | `527E BB50 EE01 0E39` |
| `v1798654384` | 30.12.2026 | V 1.139.26.K | Build 460 | `04CA 8309 278A 5F37` |
| `v1798645263` | 30.12.2026 | V 1.138.26.K | Build 460 | `BE83 7856 3518 0F53` |
| `v1798634229` | 30.12.2026 | V 1.137.26.K | Build 460 | `AF98 E0AB 511E B608` |
| `v1798590784` | 30.12.2026 | V 1.136.26.K | Build 460 | `CCCA 4858 3A46 878B` |
| `v1798485442` | 28.12.2026 | V 1.135.26.K | Build 460 | `3B11 3630 F005 E546` |
| `v1798391352` | 27.12.2026 | V 1.134.26.K | Build 460 | `0853 358A 0363 C67E` |
| v1798389785 ² | 27.12.2026 | V 1.133.26.K | Build 460 | `6237 B8DC 30C4 C10F` |
| v1798386196 ² | 27.12.2026 | V 1.131.26.K | Build 460 | `A114 B42F BB69 BC68` |
| v1798384068 ² | 27.12.2026 | V 1.130.26.K | Build 460 | `B8CD 0B12 EDCC 2CA1` |
| v1798382245 ² | 27.12.2026 | V 1.129.26.K | Build 460 | `24D5 475F 7B1C 554B` |
| v1798375748 ² | 27.12.2026 | V 1.128.26.K | Build 459 | `827C 6D71 A4F6 8ADC` |
| `v1798370125` | 27.12.2026 | V 1.127.26.K | Build 459 | `18FA 16D4 7AEC C641` |
| v1798369016 ¹ | 27.12.2026 | V 1.126.26.K | Build 458 | `43A1 ED75 E67D 576C` |
| v1798285339 ¹ | 26.12.2026 | V 1.125.26.K | Build 458 | `5168 E61B F805 E640` |
| v1798284409 ¹ | 26.12.2026 | V 1.124.26.K | Build 458 | `137E 1E69 D000 A974` |
| v1798122698 ¹ | 24.12.2026 | V 1.123.26.K | Build 458 | `C63B AB0C 85C7 669D` |
| `v1797814707` | 21.12.2026 | V 1.122.26.K | Build 458 | `041C C0E4 5190 3957` |
| `v1797811910` | 21.12.2026 | V 1.122.26.K | Build 458 | `8CDB 4385 5101 E3FF` |
| `v1797810171` | 21.12.2026 | V 1.121.26.K | Build 458 | `0651 00E0 D74D FDF4` |
| `v1797805521` | 20.12.2026 | V 1.121.26.K | Build 457 | `204B CA63 06BE 5130` |
| `v1797727744` | 20.12.2026 | V 1.119.26.K | Build 457 | `6D5F BEB9 FA60 F8C2` |

¹ Live-Fassung ohne eigenen Tag hier: Der Quelltext kam zusammen mit `v1798370125` heraus.

² Live-Fassung ohne eigenen Tag hier: Der Quelltext kam zusammen mit `v1798391352` heraus. V 1.132 wurde nie veröffentlicht; ihre Änderungen stecken in V 1.133. Der Android-Quelltext in `kurier-android/` gehört zum aktuellen Download, App A50.

## v1798669310 – 30.12.2026

- **Persönlich gescannt, jetzt sichtbar.** Einer von beiden scannt den Code des anderen, das andere Handy bestätigt von selbst. Bis dahin steht beim Kontakt „Gescannt – warten auf Gegenseite“, danach „Persönlich gescannt“; das ersetzt „Persönlich geprüft“. Ging die Bestätigung verloren, fragt das wartende Handy von selbst nach.
- **Nachrichten-Details: eigene Zeile „Persönlich gescannt“.** Sie zeigt für jede Nachricht, ob das Geheimnis vom Scannen in ihrem Schlüssel steckt; in Gruppen nur, wenn das für alle Empfänger gilt. Bei älteren Nachrichten fehlt die Zeile, weil es nicht aufgezeichnet wurde.
- **Neues Handy:** Auch persönlich gescannte Kontakte werden erst nach deinem Ja auf ein neues Handy umgestellt.
- **Behoben: Kontakte ließen sich nicht neu verbinden.** Hatten zwei schon das quantensichere Geheimnis ausgehandelt und einer hatte den Kontakt nicht mehr, wurde er nach erneutem Scannen nie gefragt: Die Anfrage war mit dem alten Geheimnis verschlossen. Eine Anfrage beginnt jetzt immer frisch. Betroffen ist V 1.139; seit wann, wurde nicht geprüft.
- **Quantensicherer Austausch gleich nach dem Scannen,** ohne dass jemand zuerst schreiben muss.
- **Android-App A50:** Tor-Verbindungen, die beim Start hängen bleiben, werden nach wenigen Sekunden geschlossen und neu aufgebaut. Nicht gemessen: Mobilfunk, sehr langsame Netze.

## v1798654384 – 30.12.2026

- **Kurier (Android-App):** Der Schalter „Immer verbunden“ ist weg. Er spart kaum noch Akku, und ausgeschaltet kamen Nachrichten bis zu 15 Minuten später. Wer ihn ausgeschaltet hatte, wird beim nächsten Start wieder umgestellt.

## v1798645263 – 30.12.2026
- **Zweite Hülle quantensicher.** Der innere Umschlag mit dem Tagesschlüssel (OFFK3Y-Gerät oder Goldbrief auf beiden Seiten) bekommt ein eigenes ML-KEM-768-Geheimnis, ausgehandelt innerhalb dieses Umschlags und unabhängig vom äußeren. Es greift nach einigen Nachrichten hin und her (`DESIGN.md`).
- **Ablagen nennen den Absender nicht mehr.** Große Dateien werden jetzt mit Einmal-Scheinen abgelegt, die der Online-Server blind unterschreibt, statt mit dem Postfach-Geheimnis. Der Server kann einen Schein prüfen, aber nicht sagen, an wen er ging. Grenze: Wer den iPhone-Browser ohne Tor nutzt, zeigt dem Server weiter seine IP-Adresse.
- **Senden und Abholen laufen über getrennte Leitungen.**
- **Einladungen verfallen endgültig.** Ein Einladungscode ohne gültige Einmal-Nummer oder ein schon benutzter führt zu keiner Anfrage mehr; die andere Seite erfährt, dass der Code nicht mehr gilt.
- **Behoben: verlorene Nachrichten nach mehr als 3 Tagen ohne Netz.** Mit OFFK3Y-Gerät oder Goldbrief wurden alte Tagesschlüssel kurz nach dem Start gelöscht, bevor wartende Nachrichten abgeholt waren; diese konnten unlesbar bleiben. Jetzt werden sie gelöscht, sobald der Briefkasten leer ist, spätestens nach 500 Runden. Betroffen waren Fassungen bis V 1.137.
- **Behoben:** Einen Kontakt mit noch offener Anfrage nochmal zu scannen, schickte keine neue Anfrage.

## v1798634229 – 30.12.2026
- **Behoben: WebRTC-Umwege über Rahmen.** Am iPhone konnte fremder Code im Kurier über eingebettete Rahmen noch eine WebRTC-Verbindung öffnen und so die IP-Adresse verraten. Rahmen sind jetzt per Regel (`frame-src 'none'`) und in `boot.js` gesperrt.
- **Behoben: Tarnstimme.** Trotz „Immer Tarnstimme“ schickte das Fenster „Neue Nachricht“ die echte Stimme, ebenso wenn die Tarnung ausfiel. Jetzt geht ohne Tarnung nichts hinaus, und die App meldet es.
- Bekannte Grenzen: Der Server kann eine große Datei weiter dem Postfach des Absenders zuordnen; Senden und Abholen können sich eine Leitung teilen; mit einer alten Einladung lässt sich noch anfragen (der Einlader wird immer gefragt). Die Lösung für alle drei ist in Arbeit.

## v1798590784 – 30.12.2026
- **Behoben: keine Post nach dem Notfall-Code.** Danach konnte der Kurier senden, holte aber nie wieder Nachrichten ab; Kontakte ließen sich nicht neu verbinden. Betroffen waren V 1.116 bis V 1.135; ein betroffenes Handy erholt sich mit diesem Update.
- **Behoben: Ort in Videos.** Orts- und Gerätedaten waren nur als unbenutzt markiert und standen weiter lesbar in der Datei. Jetzt werden sie überschrieben; Spuren außer Bild und Ton entfallen.
- Fotos, Sprachnachrichten und Videos werden vor dem Verschlüsseln auf feste Größen aufgefüllt.
- Android-App A49 ist der aktuelle Download: Verbindungen nur zu Onion-Adressen, UDP für die ganze App gesperrt (WebRTC kann die IP-Adresse nicht verraten), schnelleres Klingeln, wenn das Handy offline war.
- Bekannte Grenzen: Der Server kann eine abgelegte große Datei weiter dem Briefkasten des Absenders zuordnen; im Browser auf dem iPhone ist WebRTC nur für unseren eigenen Code abgeschaltet.

## v1798485442 – 28.12.2026
- **Kurier auf dem iPhone: geteilter Tresor-Schlüssel.** Die Hälfte des Schlüssels zu den gespeicherten Chats liegt jetzt beim Online-Server. Vor jeder Herausgabe prüft der Server im Code-Haus, ob dort unser unterschriebenes `sw.js` liegt; eine fremde Datei sperrt alle iPhone-Hälften (`tagescode.py`, `tresor.js`, `kammer.js`). Nach dem Schließen öffnen sich die Chats auf dem iPhone nur mit Internet. Grenzen: `THREAT_MODEL.md`, Grenze 2.
- Online-Server: Tagesgrenze für neue Anmeldungen.
- Homepage: Formular zum Widerrufen eines Vertrags; die Technik-Seite nennt die Grenzen des Code-Hauses.

## v1798391352 – 27.12.2026
- Die Android-App A45 ist der aktuelle Download. Technik-Seite: Der Schlüssel des Kuriers liegt entweder im gesicherten Bereich des Handys oder ist mit einem Schlüssel daraus verschlüsselt.
- Repository, nach dem Tag ergänzt: Quelltext der 2FA-App (`offline-apps/codes/`).

## v1798389785 – 27.12.2026
- **Android-App A45** (`Kammer.java`): Die App misst, wo Android einen neuen Kurier-Schlüssel wirklich ablegt. Auf manchen Handys landet der ECDH-Schlüssel ohne Hinweis nur in Software; dort wird er jetzt mit einem AES-Schlüssel aus der gesicherten Hardware verschlüsselt abgelegt (gemessen an drei Handys von 2018 bis 2025). Zum Rechnen muss so ein Schlüssel im Speicher der App geöffnet werden; eine halbe Sekunde nach der letzten Rechnung wird er jetzt verworfen. Mit A44 blieben Kopien im Speicher, solange die App lief. Grenze: Ein fester Kurier-Schlüssel, der mit A44 auf so einem Handy neu angelegt wurde, bleibt in Software; Briefkasten-Schlüssel werden sofort ersetzt.
- Kurier: Die Sperrseite am PC erscheint sofort, und eine dort noch offene ältere Fassung schaltet von selbst um.
- Homepage: Der Kurier ist als eigenständiger Messenger für jeden Tag beschrieben.

## v1798386196 – 27.12.2026
- Kurier: läuft nur noch auf Handys (Android-App, iPhone-Browser). Ein PC-Browser legt den Schlüssel lesbar in seine Dateien, darum startet der Kurier dort nicht mehr, und der Online-Server lehnt solche Anfragen ab. Wer das Programm verändert, kann das für sich umgehen.

## v1798384068 – 27.12.2026
- Kurier: **Geheimnis beim persönlichen Scannen.** Der Kontakt-Code auf dem Bildschirm enthält ein zufälliges Geheimnis, das nie über das Netz geht und in den Nachrichtenschlüssel eingemischt wird (siehe `DESIGN.md`).
- Android-App A44 als Download.

## v1798382245 – 27.12.2026
- Kurier: Chats liegen immer verschlüsselt auf dem Handy, auch ohne Kurz-Code. **Android-App A44**: Der private Schlüssel des Kuriers zieht aus dem Browser-Speicher, wo er in den Dateien der App lesbar war, in den Android-Keystore um oder wird damit verschlüsselt (`Kammer.java`, `kammer.js`). Alte lesbare Reste werden einmal geräumt (`umraeumen.js`).
- Kurier + Online-Server: **Empfangsbestätigung** zwischen den Kurieren; eine Nachricht, die nicht angekommen ist, wird von selbst noch einmal geschickt.
- Offline-Server: Die Mindest-Fassung des Kuriers (Block `MINF`, `"OKMF1"`) und der Schein, der einen Goldbrief an eine Kurier-Adresse bindet (Block `BSCH`, `"SBB2|"`), werden jetzt offline unterschrieben. Vorher lag der Schlüssel für den Goldbrief-Schein auf dem Online-Server.
- Codec Build 460: nimmt die Sperrliste nur mit der Unterschrift des Offline-Servers an; Codec und Offline-Apps speichern nie etwas ohne den Geräteschlüssel. Offline-Apps: eine Diagnose-Seite, verschlüsselt gespeichert.

## v1798375748 – 27.12.2026
- Kurier: Das Wappen einer Gruppe zeigt den niedrigsten Schutz unter ihren Mitgliedern, und die Mitgliederliste zeigt das Wappen jedes Mitglieds.

## v1798370125 – 27.12.2026
- Kurier: Die Hinweise „Nachrichten werden abgeholt“ und „Sichere Verbindung wird hergestellt“ stehen nie mehr gleichzeitig da.
- Codec Build 459: keine Lücke im ML-KEM-Schutz beim Schlüsselwechsel – der bisherige Schlüssel gilt weiter, bis der Kontakt den neuen bestätigt hat.
- Offline-Server: **Notfall-Kopie** (`notfall_kopie.py`, `oberflaeche/notfall.js`). Eine verschlüsselte Datei mit dem Tresor (ohne die Tagesschlüssel) und den Schlüsseln für App-Signatur, Onion-Adresse und Geräteverwaltung, für ein Laufwerk, das nie an einen Online-Rechner kommt. Sie wird nach dem Schreiben zurückgelesen und geöffnet, erst dann verschwinden ältere Kopien. Daraus lässt sich ein neuer Offline-Laptop wiederherstellen.

## v1798369016 – 27.12.2026
- Kurier: Nachrichten werden nach dem Öffnen früher abgeholt, mit sichtbarem Hinweis. Zwei Ursachen für verlorene Nachrichten behoben: Abgeholte Nachrichten werden jetzt gesichert, bevor sie verarbeitet werden, und eine veraltete Sitzungskopie kann den Tresor nicht mehr überschreiben.

## v1798285339 – 26.12.2026
- Kurier: Die Notiz-Tarnung fragt nach dem Kurz-Code nicht mehr doppelt nach dem Tür-Code.

## v1798284409 – 26.12.2026
- Kurier + Online-Server: **Klingel-Leitung** – das Handy hält eine Verbindung offen und erfährt sofort, dass etwas wartet (kein Absender, kein Inhalt). Mitteilungen auf dem iPhone bleiben angemeldet. Im Leerlauf wird der Bildschirm seltener neu gezeichnet.

## v1798122698 – 24.12.2026
- Kurier: derselbe ML-KEM-Schlüsselwechsel ohne Lücke wie in Codec Build 459. Online-Server: Die Filme der Homepage kommen vom eigenen Server, kein fremdes Netz mehr.

## v1797814707 – 21.12.2026
- Nur Homepage: nach einer Inhaltsprüfung berichtigt – Android 10 oder neuer, iOS 16.4 oder neuer, aktuelle Prüfsumme der App auf der Technik-Seite, ML-KEM aufgeführt, „So prüfst du selbst“ mit der Prüfnummer, Rechtstexte auch auf Englisch (verbindlich bleibt die deutsche Fassung).

## v1797811910 – 21.12.2026
- Kurier: **Siegel-Note** unter Menü → Info → „Echtheit prüfen“. Der Kurier holt die unterschriebene Dateiliste (`/api/siegel`), prüft die Unterschrift des Offline-Servers selbst und rechnet die SHA-256 jeder Datei nach, die er geladen hat. Dann zeigt er die Prüfnummer.

## v1797810171 – 21.12.2026
- Online-Server: Jeder Schritt mit einem geheimen Schlüssel (Schlüssel erzeugen, ECDH, ECDSA-Unterschrift) läuft jetzt über OpenSSL (`cryptography`). Der Code in reinem Python bleibt für den Offline-Server.
- Offline-Server + Codec Build 458: Die Listen „verloren“ und „abgelaufen“ (Kontakte, an die der Codec nicht schreiben darf) unterschreibt jetzt der Offline-Server (Block `TDVA`, `"OKVA1"`). Der Codec nimmt nur unterschriebene Listen an; vorher hätte ein veränderter Kurier Kontakte als verloren markieren können.
- Repository: `siegel_pruefen.py`, `tests/krypto_pruefen.py` (Wycheproof + Vergleich mit OpenSSL), Ablauf `pruefen`. Die Kurier-Dateien sind jetzt Byte für Byte die ausgelieferten (vorher hatten sie Windows-Zeilenenden).

## v1797805521 – 20.12.2026
- Kurier: „Echtheit prüfen“ als aufklappbare Info-Zeile mit der Adresse des Quellcodes; neue Mitglieder bekommen keinen ersten Kontakt mehr vorgeschlagen (die Ausnahme für den Admin-Kurier, die dazugehörte, ist auch weg).
- Offline-Server: **Eingangsschleuse** (`eingangsschleuse.py` – ein eigener kleiner Prozess prüft jeden Rückfilm gegen eine feste Liste von 29 Arten, auf Größe, Verschachtelung und Zeit, bevor irgendetwas anderes ihn liest), **Fahrtenschreiber** (der Online-Server schickt täglich einen Bericht – Fassung, Selbstprüfung, abgewiesene Anfragen –, den der Offline-Server 400 Tage aufhebt und mit dem vergleicht, was er unterschrieben hat), **Schlüssel-Logbuch** (ein Merkle-Baum aller Schlüssel, die der Offline-Server je beglaubigt hat, je Adresse, mit unterschriebener Wurzel im Tagespaket; jeder Kurier prüft seinen eigenen Eintrag).

## v1797727744 – 20.12.2026
- Erste öffentliche Fassung (AGPL-3.0).
