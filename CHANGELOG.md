# Changelog

*Deutsch weiter unten.*

One entry per signed release. The **check number** is the first 16 hex digits of `SHA-256("OKKS2|" + sha256(file list) + "|" + release)` – the offline server shows it before it signs, the courier shows it under Menu → Info → "Echtheit prüfen", and `python siegel_pruefen.py` recomputes it. Each release has a git tag with the same name.

| Release (tag) | Date | Courier | Codec | Check number |
|---|---|---|---|---|
| `v1797814707` | 2026-12-21 | V 1.122.26.K | Build 458 | `041C C0E4 5190 3957` |
| `v1797811910` | 2026-12-21 | V 1.122.26.K | Build 458 | `8CDB 4385 5101 E3FF` |
| `v1797810171` | 2026-12-21 | V 1.121.26.K | Build 458 | `0651 00E0 D74D FDF4` |
| `v1797805521` | 2026-12-20 | V 1.121.26.K | Build 457 | `204B CA63 06BE 5130` |
| `v1797727744` | 2026-12-20 | V 1.119.26.K | Build 457 | `6D5F BEB9 FA60 F8C2` |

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
| `v1797814707` | 21.12.2026 | V 1.122.26.K | Build 458 | `041C C0E4 5190 3957` |
| `v1797811910` | 21.12.2026 | V 1.122.26.K | Build 458 | `8CDB 4385 5101 E3FF` |
| `v1797810171` | 21.12.2026 | V 1.121.26.K | Build 458 | `0651 00E0 D74D FDF4` |
| `v1797805521` | 20.12.2026 | V 1.121.26.K | Build 457 | `204B CA63 06BE 5130` |
| `v1797727744` | 20.12.2026 | V 1.119.26.K | Build 457 | `6D5F BEB9 FA60 F8C2` |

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
