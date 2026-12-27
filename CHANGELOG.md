# Changelog

*Deutsch weiter unten.*

One entry per signed release. The **check number** is the first 16 hex digits of `SHA-256("OKKS2|" + sha256(file list) + "|" + release)` – the offline server shows it before it signs, the courier shows it under Menu → Info → "Echtheit prüfen", and `python siegel_pruefen.py` recomputes it. Each release has a git tag with the same name.

| Release (tag) | Date | Courier | Codec | Check number |
|---|---|---|---|---|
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

¹ Live version without a tag of its own here: the source was published together with `v1798370125`. The Android source in `kurier-android/` belongs to the current download, app A42.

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

¹ Live-Fassung ohne eigenen Tag hier: Der Quelltext kam zusammen mit `v1798370125` heraus. Der Android-Quelltext in `kurier-android/` gehört zum aktuellen Download, App A42.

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
