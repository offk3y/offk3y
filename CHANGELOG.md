# Changelog / Änderungsliste

One entry per signed release. The **check number** is the first 16 hex digits of `SHA-256("OKKS2|" + sha256(file list) + "|" + release)` – the offline server shows it before it signs, the courier shows it under Menu → Info → "Echtheit prüfen", and `python siegel_pruefen.py` recomputes it. Each release has a git tag with the same name.

Ein Eintrag je unterschriebener Fassung. Die **Prüfnummer** zeigt der Offline-Server vor dem Unterschreiben, der Kurier unter Menü → Info → „Echtheit prüfen“, und `python siegel_pruefen.py` rechnet sie nach. Jede Fassung hat ein Git-Tag mit demselben Namen.

| Release (tag) | Date | Courier | Codec | Check number |
|---|---|---|---|---|
| `v1797814707` | 2026-12-21 | V 1.122.26.K | Build 458 | `041C C0E4 5190 3957` |
| `v1797811910` | 2026-12-21 | V 1.122.26.K | Build 458 | `8CDB 4385 5101 E3FF` |
| `v1797810171` | 2026-12-21 | V 1.121.26.K | Build 458 | `0651 00E0 D74D FDF4` |
| `v1797805521` | 2026-12-20 | V 1.121.26.K | Build 457 | `204B CA63 06BE 5130` |
| `v1797727744` | 2026-12-20 | V 1.119.26.K | Build 457 | `6D5F BEB9 FA60 F8C2` |

## v1797814707 – 2026-12-21
- Website only: corrected after a content review – Android 10 or later, iOS 16.4 or later, current app checksum on the technology page, ML-KEM listed, "how to check" with the check number, legal texts also in English (the German version stays binding).
- Homepage nach Inhaltsprüfung berichtigt (Android 10, iOS 16.4, Prüfsumme der App, ML-KEM, Prüfnummer), Rechtstexte auch englisch.

## v1797811910 – 2026-12-21
- Courier: **seal note** under Menu → Info → "Echtheit prüfen". The courier fetches the signed file list (`/api/siegel`), checks the offline server's signature itself and recomputes the SHA-256 of every file it has loaded, then shows the check number.
- Kurier: **Siegel-Note** – der Kurier prüft die Unterschrift und jede geladene Datei selbst und zeigt die Prüfnummer.

## v1797810171 – 2026-12-21
- Online server: every step with a secret key (key generation, ECDH, ECDSA signature) now runs through OpenSSL (`cryptography`). The plain-Python code remains for the offline server.
- Offline server + Codec Build 458: the lists "lost" and "expired" (contacts the Codec must not write to) are signed by the offline server (block `TDVA`, `"OKVA1"`). The Codec only accepts signed lists; before, a changed courier could have marked contacts as lost.
- Repository: `siegel_pruefen.py`, `tests/krypto_pruefen.py` (Wycheproof + OpenSSL comparison), workflow `pruefen`. Courier files are now byte for byte the delivered files (line endings were CRLF before).
- Online-Server rechnet geheime Schritte mit OpenSSL · Offline-Server unterschreibt die Listen „verloren“/„abgelaufen“, Codec 458 glaubt nur diese · Prüfprogramm, Krypto-Tests und Prüf-Ablauf im Repo.

## v1797805521 – 2026-12-20
- Courier: "Echtheit prüfen" as a fold-out info line with the source code address; no automatic first contact for new members any more (and the related exception for the admin courier is gone).
- Offline server: **input lock** (`eingangsschleuse.py` – every return film is checked by a separate small process against a whitelist of 29 kinds, size, depth and time limits before anything else reads it), **trip recorder** (the online server sends a daily report – release, self-check, rejected requests – that the offline server keeps for 400 days and compares with what it signed), **key log** (a Merkle tree of every key the offline server ever certified per address, signed root in the day package; each courier checks its own entry).
- Kurier: „Echtheit prüfen“ als Info-Zeile + Quellcode · kein Kontakt-Vorschlag mehr · Offline-Server: Eingangsschleuse, Fahrtenschreiber, Schlüssel-Logbuch.

## v1797727744 – 2026-12-20
- First public release (AGPL-3.0). / Erste öffentliche Fassung.
