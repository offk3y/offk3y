# Files and words

*Deutsch weiter unten.*

## Files that appear twice – and why

| Files | Same? | Why |
|---|---|---|
| `kurier/*.py` and `kurier/web/_server/*.py` | identical | `_server/` is the copy of the server programme that sits inside the signed file list (`siegel.txt`). The online server installs only from this signed copy. |
| `kurier/tag_krypto.py` and `offline-server/tag_krypto.py` | **different** | Same formats, two runtimes. The online server copy uses OpenSSL (`cryptography`) for every step with a secret key. The offline server copy is plain Python (no extra packages on the offline laptop) and has one function the other copy does not need (`ecdsa_signieren_h`). `tests/krypto_pruefen.py` tests both. |
| `codec/codec_pq.js` = `kurier/web/pq.js`, `codec/codec_mlkem.js` = `kurier/web/pq_mlkem.js` | identical | Post-quantum part (ML-KEM-768); courier and Codec must compute exactly the same. |
| `codec/lib/*` and `kurier/web/lib/*` (jsQR, zxing, qrcode, opus) | identical (`zxing-wasm-daten.js` differs only in its line endings) | Each app delivers its own copy of the libraries; the OFFK3Y device never loads anything from the internet. |
| `codec/qrpack.js`, `scannerapp.js`, `i18n.js`, `funkengewebe.js`, `neonknopf.js`, `suchfeld_x.js` and the start images | identical in courier and Codec | shared building blocks |
| `style.css`, `design.css`, `nachrichtdetails.js`, `fotostudio.js`, `meincode.js` … in `codec/` and `kurier/web/` | **different** | same name, separate app – the Codec and the courier have their own screens |
| `kurier/web/lib/btc/*` and `offline-apps/krypto/*` | **different** | Bitcoin libraries (scure/noble) in two builds: the courier only prepares, the offline wallet signs |
| `kurier/onion_tls/*` and `kurier/web/_server/onion_tls/*` | identical | certificate authority for the HTTPS entrance of the onion address (public part only) |

## Folder names

`kurier` = courier, website and online server · `codec` = Codec app on the OFFK3Y device · `offline-apps` = further apps on the device · `offline-server` = offline server (`oberflaeche` = its web interface, `einrichtung` = setup and check scripts) · `uebergabe` = handover computer between offline server and online side · `kurier-android` = Android app.

## Glossary German → English

| German (in code and UI) | English | Meaning |
|---|---|---|
| Kurier | courier | the messenger app (Android app or web) |
| Kurier-App / Kurier-Web | courier app / courier web | Android app "Notizen" / browser version |
| OFFK3Y-Gerät | OFFK3Y device | iPhone that never goes online |
| Codec | Codec | app on the device: keys, encrypt, decrypt |
| Offline-Server; in code often `werkstatt`, `tag_server` | offline server | laptop without network, signs everything |
| Online-Server; in code `kurier.py`, `tagescode.py` | online server | mailboxes, carries only ciphertext |
| Übergabe(-Rechner); in code `bruecke` | handover computer | films the offline server's codes and shows the return film |
| Siegel, `siegel.txt` | seal | signed list of every courier file |
| Prüfnummer | check number | first 16 hex digits of the seal hash, shown before signing and in the courier |
| Tagescode | day code | daily key envelope for one device |
| Tagespaket | day package | everything the offline server sends to the online server each day |
| Rückfilm | return film | events from the online server to the offline server |
| Ausweis | ID card | offline signature on an address + key |
| Schlüssel-Logbuch | key log | append-only Merkle tree of every certified key |
| Fahrtenschreiber | trip recorder | daily server report kept on the offline server |
| Eingangsschleuse | input lock | separate process that checks every return film first |
| Briefkasten-Schlüssel | mailbox key | weekly receive-only key of a courier |
| Hülle (zweite Hülle) | envelope (second envelope) | inner encryption layer between two contacts who both have an OFFK3Y device or a gold letter |
| Goldbrief | gold letter | card with a hidden one-time QR code, sent by post and scanned: a second key for the courier that never travels over the internet (level between courier and OFFK3Y device) |
| Fach | mailbox (slot) | where the server keeps packets for an address |
| Anklopfen | knock | contact request |
| Wappen | badge | protection level shown at a contact |
| Wächter | watchdog | compares the code house and website with the seal |
| Code-Haus | code house | `offk3y.github.io/app`, the signed courier for browsers |
| Notfall-Code | emergency code | wipes the courier |
| Tresor | vault | encrypted storage on the device |

---

# Dateien und Wörter (Deutsch)

## Dateien, die doppelt vorkommen – und warum

| Dateien | Gleich? | Warum |
|---|---|---|
| `kurier/*.py` und `kurier/web/_server/*.py` | gleich | `_server/` ist die Kopie des Server-Programms, die in der unterschriebenen Dateiliste (`siegel.txt`) steht. Der Online-Server spielt nur diese unterschriebene Kopie ein. |
| `kurier/tag_krypto.py` und `offline-server/tag_krypto.py` | **verschieden** | Gleiche Formate, zwei Umgebungen. Die Fassung für den Online-Server rechnet jeden Schritt mit einem geheimen Schlüssel über OpenSSL (`cryptography`). Die Fassung für den Offline-Server ist reines Python (keine Zusatzpakete auf dem Offline-Laptop) und hat eine Funktion, die die andere nicht braucht (`ecdsa_signieren_h`). `tests/krypto_pruefen.py` prüft beide. |
| `codec/codec_pq.js` = `kurier/web/pq.js`, `codec/codec_mlkem.js` = `kurier/web/pq_mlkem.js` | gleich | Der Quantenschutz (ML-KEM-768); Kurier und Codec müssen genau dasselbe rechnen. |
| `codec/lib/*` und `kurier/web/lib/*` (jsQR, zxing, qrcode, opus) | gleich (`zxing-wasm-daten.js` nur mit anderen Zeilenenden) | Jede App bringt ihre eigene Kopie der Bibliotheken mit; das OFFK3Y-Gerät lädt nie etwas aus dem Internet. |
| `codec/qrpack.js`, `scannerapp.js`, `i18n.js`, `funkengewebe.js`, `neonknopf.js`, `suchfeld_x.js` und die Startbilder | in Kurier und Codec gleich | gemeinsame Bausteine |
| `style.css`, `design.css`, `nachrichtdetails.js`, `fotostudio.js`, `meincode.js` … in `codec/` und `kurier/web/` | **verschieden** | gleicher Name, andere App – Codec und Kurier haben eigene Bildschirme |
| `kurier/web/lib/btc/*` und `offline-apps/krypto/*` | **verschieden** | Bitcoin-Bibliotheken (scure/noble) in zwei Fassungen: Der Kurier bereitet nur vor, unterschrieben wird in der Offline-Wallet |
| `kurier/onion_tls/*` und `kurier/web/_server/onion_tls/*` | gleich | Zertifizierungsstelle für den HTTPS-Eingang der Onion-Adresse (nur der öffentliche Teil) |

## Ordnernamen

`kurier` = Kurier, Homepage und Online-Server · `codec` = der Codec auf dem OFFK3Y-Gerät · `offline-apps` = weitere Apps auf dem Gerät · `offline-server` = Offline-Server (`oberflaeche` = seine Weboberfläche, `einrichtung` = Skripte zum Einrichten und Prüfen) · `uebergabe` = Übergabe-Rechner zwischen Offline-Server und Online-Seite · `kurier-android` = Android-App.

## Die Wörter im Einzelnen

Die englischen Entsprechungen stehen oben in der Tabelle „Glossary“.

| Wort | Bedeutung |
|---|---|
| Kurier | der Messenger (Android-App oder Web) |
| Kurier-App / Kurier-Web | Android-App „Notizen“ / Fassung im Browser |
| OFFK3Y-Gerät | iPhone, das nie online geht |
| Codec | App auf dem Gerät: hat die Schlüssel, verschlüsselt und entschlüsselt |
| Offline-Server; im Code oft `werkstatt`, `tag_server` | Laptop ohne Netz, unterschreibt alles |
| Online-Server; im Code `kurier.py`, `tagescode.py` | Postfächer, trägt nur Verschlüsseltes |
| Übergabe-Rechner; im Code `bruecke` | filmt die Codes des Offline-Servers ab und zeigt den Rückfilm |
| Siegel, `siegel.txt` | unterschriebene Liste aller Kurier-Dateien |
| Prüfnummer | die ersten 16 Hex-Stellen der Siegel-Prüfsumme; zu sehen vor dem Unterschreiben und im Kurier |
| Tagescode | täglicher Schlüssel-Umschlag für ein Gerät |
| Tagespaket | alles, was der Offline-Server täglich an den Online-Server schickt |
| Rückfilm | Ereignisse vom Online-Server an den Offline-Server |
| Ausweis | Offline-Unterschrift über Adresse + Schlüssel |
| Schlüssel-Logbuch | Merkle-Baum aller je beglaubigten Schlüssel, wächst nur |
| Fahrtenschreiber | täglicher Server-Bericht, aufbewahrt auf dem Offline-Server |
| Eingangsschleuse | eigener Prozess, der jeden Rückfilm zuerst prüft |
| Briefkasten-Schlüssel | wöchentlicher Schlüssel eines Kuriers, nur zum Empfangen |
| Hülle, zweite Hülle | innere Verschlüsselungsschicht zwischen zwei Kontakten, die beide ein OFFK3Y-Gerät oder einen Goldbrief haben |
| Goldbrief | Karte mit verdecktem Einmal-QR-Code, per Post verschickt und gescannt: ein zweiter Schlüssel für den Kurier, der nie durchs Internet reist (Stufe zwischen Kurier und OFFK3Y-Gerät) |
| Fach | Postfach, in dem der Server Pakete für eine Adresse aufbewahrt |
| Anklopfen | Kontaktanfrage |
| Wappen | zeigt an einem Kontakt, wie gut er geschützt ist |
| Wächter | vergleicht Code-Haus und Homepage mit dem Siegel |
| Code-Haus | `offk3y.github.io/app`, der unterschriebene Kurier für Browser |
| Notfall-Code | löscht den Kurier |
| Tresor | verschlüsselter Speicher auf dem Gerät |
