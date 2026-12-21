# Files and words / Dateien und Wörter

## Files that appear twice – and why

| Files | Same? | Why |
|---|---|---|
| `kurier/*.py` and `kurier/web/_server/*.py` | identical | `_server/` is the copy of the server programme that sits inside the signed file list (`siegel.txt`). The online server installs only from this signed copy. |
| `kurier/tag_krypto.py` and `offline-server/tag_krypto.py` | **different** | Same formats, two runtimes. The online server copy uses OpenSSL (`cryptography`) for every step with a secret key. The offline server copy is plain Python (no extra packages on the offline laptop) and has one extra function (`ecdsa_signieren_h`). `tests/krypto_pruefen.py` tests both. |
| `codec/codec_pq.js` = `kurier/web/pq.js`, `codec/codec_mlkem.js` = `kurier/web/pq_mlkem.js` | identical | Post-quantum part (ML-KEM-768); courier and Codec must compute exactly the same. |
| `codec/lib/*` and `kurier/web/lib/*` (jsQR, zxing, qrcode, opus) | identical | Each app delivers its own copy of the libraries; the OFFK3Y device never loads anything from the internet. |
| `codec/qrpack.js`, `scannerapp.js`, `i18n.js`, `funkengewebe.js`, `neonknopf.js`, `suchfeld_x.js` and the start images | identical in courier and Codec | shared building blocks |
| `style.css`, `design.css`, `nachrichtdetails.js`, `fotostudio.js`, `meincode.js` … in `codec/` and `kurier/web/` | **different** | same name, separate app – the Codec and the courier have their own screens |
| `kurier/web/lib/btc/*` and `offline-apps/krypto/*` | **different** | Bitcoin libraries (scure/noble) in two builds: the courier only prepares, the offline wallet signs |
| `kurier/onion_tls/*` and `kurier/web/_server/onion_tls/*` | identical | certificate authority for the HTTPS entrance of the onion address (public part only) |

## Folder names

`kurier` = courier · `codec` = Codec app on the OFFK3Y device · `offline-apps` = further apps on the device · `offline-server` = offline server (`oberflaeche` = its web interface, `einrichtung` = setup and check scripts) · `uebergabe` = transfer computer between offline server and online side · `kurier-android` = Android app.

## Glossary German → English

| German (in code and UI) | English | Meaning |
|---|---|---|
| Kurier | courier | the messenger app (Android app or web) |
| Kurier-App / Kurier-Web | courier app / courier web | Android app "Notizen" / browser version |
| OFFK3Y-Gerät | OFFK3Y device | iPhone that never goes online |
| Codec | Codec | app on the device: keys, encrypt, decrypt |
| Offline-Server; in code often `werkstatt`, `tag_server` | offline server | laptop without network, signs everything |
| Online-Server; in code `kurier.py`, `tagescode.py` | online server | mailboxes, carries only ciphertext |
| Übergabe(-Rechner); in code `bruecke` | transfer computer | films the offline server's codes and shows the return film |
| Siegel, `siegel.txt` | seal | signed list of every courier file |
| Prüfnummer | check number | first 16 hex digits of the seal hash, shown before signing and in the courier |
| Tagescode | day code | daily key envelope for one device |
| Tagespaket | day package | everything the offline server sends to the online server each day |
| Rückfilm | return film | events from the online server to the offline server |
| Ausweis | ID (certificate) | offline signature on an address + key |
| Schlüssel-Logbuch | key log | append-only Merkle tree of every certified key |
| Fahrtenschreiber | trip recorder | daily server report kept on the offline server |
| Eingangsschleuse | input lock | separate process that checks every return film first |
| Briefkasten-Schlüssel | mailbox key | weekly receive-only key of a courier |
| Hülle (zweite Hülle) | envelope (second envelope) | inner encryption layer between two device owners |
| Goldbrief | gold letter | one-time code that gives a courier a second, offline-certified key |
| Fach | mailbox (slot) | where the server keeps packets for an address |
| Anklopfen | knock | contact request |
| Wappen | badge | protection level shown at a contact |
| Wächter | watchdog | compares the code house and website with the seal |
| Code-Haus | code house | `offk3y.github.io/app`, the signed courier for browsers |
| Notfall-Code | emergency code | wipes the courier |
| Tresor | vault | encrypted storage on the device |

---

**Deutsch kurz:** Doppelte Dateien sind meist absichtlich gleich (geteilte Bausteine, signierte Server-Kopie in `_server/`). Bewusst verschieden sind die beiden `tag_krypto.py` (Online-Server mit OpenSSL, Offline-Server reines Python) sowie gleichnamige Bildschirm-Dateien von Kurier und Codec. Die Tabelle oben übersetzt die deutschen Begriffe aus Code und Oberfläche.
