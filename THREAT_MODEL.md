# Threat model

Short and honest: who can do what, and where the limits are. If you find something that contradicts this document, that is a finding (see `SECURITY.md`).

*Deutsch weiter unten.*

## Parts

- **Courier** (ice blue, online): the messenger. As **courier app** on Android (over Tor) or as **courier web** in the iPhone browser, loaded from the code house `https://offk3y.github.io/app/`.
- **OFFK3Y device** (gold, offline): an iPhone that never goes online. On it run the **codec** (holds the keys, encrypts and decrypts) and the **offline apps**. Data reaches it only as QR codes on a screen.
- **Online server**: stores and forwards ciphertext. Only couriers with an ID card issued by the offline server are admitted.
- **Offline server**: has no network. It signs every courier release (the seal), issues ID cards and day codes and builds updates for the OFFK3Y device.
- **Handover computer**: online computer that films the offline server's QR film and passes it to the online server. It holds no keys.
- **Code house**: static copy of the courier on GitHub Pages. Every file is listed in `siegel.txt`, signed by the offline server.

## Attackers and what they get

| Attacker | Can | Cannot |
|---|---|---|
| **Takes over the online server** (or its hosting) | See ciphertext, timing, sizes and mailbox numbers. Without Tor also IP addresses. Delay or drop messages. | Read messages. Change the code of the courier app or courier web (both accept only sealed files). Issue ID cards: they come only from the offline server. (Registration itself is open to everyone.) |
| **Takes over the online server and the website** | Change the website `offk3y.de` | Stay unnoticed: a watchdog compares the website with the sealed list every 30 minutes and raises an alarm. |
| **Gets write access to our release files, but not to the GitHub account** | Put unsigned files into `offk3y/app-eingang` | Get them published: `offk3y/app` only publishes a release whose offline seal matches every single file, `sw.js` included. |
| **Takes over our GitHub account** | Switch that check off, replace `sw.js` and send changed code to the courier web on iPhones. That code can read what is typed from then on | Read the chats already stored on the iPhone, as long as the online server sees the foreign file (see limit 2). Do this to the courier app on Android, which checks the seal itself. Do it unnoticed: the watchdog compares every file and raises an alarm. |
| **Network** (Wi-Fi, provider) | See that you use OFFK3Y, unless you use Tor | Read content (TLS, plus end-to-end encryption inside) |
| **Films the screen during a QR transfer** | Record what is shown | Read it: messages in the films are encrypted for the receiving device. Update films contain only public code. |
| **Steals an unlocked courier phone** | Read the courier's chats | Read anything stored only on the OFFK3Y device. Copy the courier's private key off the phone: the Android app (from A45) keeps it in the phone's secure hardware or encrypted with a key from it, on the iPhone the browser protects it with a key from Apple's Keychain. PC browsers would not offer this protection, so since V 1.131 the courier does not start there. This lock protects normal users: whoever modifies the program on their own computer can bypass it for themselves. |
| **Steals a locked courier phone** | Guess the short code | Get far: 10 wrong attempts in total (short code and security word together) wipe the courier's data, with growing wait times in between. |
| **Steals an OFFK3Y device** | Try patterns | Get far: the vault is encrypted with a pattern of at least 20 cells plus a short code. Failed attempts lock it. An emergency pattern wipes the chats. |
| **Takes over the handover computer** | See the QR films (encrypted) | Sign anything. The handover computer has no keys. |
| **Takes over the offline server** | Everything the offline server can do, because it is the trust anchor | Do it remotely: the offline server has no network. Its program is checked against a checksum list before every start. |
| **Sits down at the offline server** (physical access) | See the QR film that is running | Work on it: while the film runs in full screen, the offline server itself locks the workshop. Leaving the film asks for a PIN (at least 6 characters, 5 wrong attempts → 5 minutes wait). A new tab, closing the browser or the task manager change nothing, because the lock sits in the server program. Restarting it asks for the admin password, and all keys are stored encrypted with that password (PBKDF2, 600,000 rounds). |

## Known limits

1. **First start of courier web.** The very first page load, before the service worker is installed, comes straight from the network unchecked. That is why we say: add it to the home screen, close it completely, then open it again. The courier app does not have this gap.
2. **`sw.js` cannot check itself.** A changed `sw.js` could skip the check. That is why `offk3y/app` only publishes releases whose seal matches every file, `sw.js` included. Bypassing this takes our GitHub account. The watchdog also compares this file in every round. Since V 1.135 the vault key on an iPhone is split: half of it lies on the online server (`anteil_*` in `tagescode.py`). Before every release the server fetches `sw.js` from the code house itself and compares it with the offline signature, and it also checks every 30 seconds. A foreign file locks all halves created so far for good, even if the genuine file is put back. When the browser reports a new `sw.js`, the courier removes the open session from session storage before that file can run, then checks it. What remains: if neither the server nor the phone notices the foreign file, the half is released. A foreign program can show its own input fields. Trade-off: after a cold start, chats on the iPhone only open with a server connection.
3. **Targeted delivery.** If only a single user gets changed files, a watchdog will not see it. Tor and the sealed courier app help, but do not close this completely for courier web.
4. **Website.** Browsers cannot check a normal web page against a signature. Changes are detected by the watchdog (within about 30 minutes), not prevented.
5. **Without Tor** (for example courier web on an iPhone) the online server sees IP addresses. It could therefore link who writes to whom by timing. With the courier app (Tor built in) this is not possible.
6. **Watchdog alarms are not signed.** A stranger can trigger at most one false alarm every 30 minutes.
7. **iOS 15**: the content security policy contains `'unsafe-eval'` for the QR reader on old iPhones.
8. **Push notifications** on iPhones go through Apple's push service. Apple sees that a notification was sent, not what is in it.

## Not in scope of this model

Malware with root rights on a phone, breaking the iOS sandbox, and physical coercion of the user (for that there is the emergency code).

---

# Bedrohungsmodell (Deutsch)

Kurz und ehrlich: wer was kann und wo die Grenzen liegen. Wer etwas findet, das diesem Dokument widerspricht, hat einen Fund (siehe `SECURITY.md`).

## Teile

- **Kurier** (Eisblau, online): der Messenger. Als **Kurier-App** auf Android (über Tor) oder als **Kurier-Web** im iPhone-Browser, geladen aus dem Code-Haus `https://offk3y.github.io/app/`.
- **OFFK3Y-Gerät** (Gold, offline): ein iPhone, das nie online geht. Darauf laufen der **Codec** (hält die Schlüssel, ver- und entschlüsselt) und die **Offline-Apps**. Daten erreichen es nur als QR-Codes auf einem Bildschirm.
- **Online-Server**: speichert und leitet Verschlüsseltes weiter. Hinein kommen nur Kuriere mit einem Ausweis vom Offline-Server.
- **Offline-Server**: hat kein Netz. Unterschreibt jede Kurier-Fassung (das Siegel), stellt Ausweise und Tagescodes aus und baut Updates für das OFFK3Y-Gerät.
- **Übergabe-Rechner**: Online-Rechner, der den QR-Film des Offline-Servers abfilmt und an den Online-Server gibt. Er hat keine Schlüssel.
- **Code-Haus**: feste Kopie des Kuriers auf GitHub Pages. Jede Datei steht in `siegel.txt`, unterschrieben vom Offline-Server.

## Angreifer und was sie bekommen

| Angreifer | Kann | Kann nicht |
|---|---|---|
| **Übernimmt den Online-Server** (oder das Hosting) | Verschlüsseltes, Zeiten, Größen und Postfach-Nummern sehen. Ohne Tor auch IP-Adressen. Nachrichten verzögern oder verwerfen. | Nachrichten lesen. Den Code von Kurier-App oder Kurier-Web ändern (beide nehmen nur besiegelte Dateien). Ausweise ausstellen: Sie kommen nur vom Offline-Server. (Anmelden kann sich jeder.) |
| **Übernimmt Online-Server und Homepage** | Die Homepage `offk3y.de` ändern | Unbemerkt bleiben: ein Wächter vergleicht die Homepage alle 30 Minuten mit der besiegelten Liste und schlägt Alarm. |
| **Kann in unsere Fassungs-Ablage schreiben, hat aber nicht das GitHub-Konto** | Nicht unterschriebene Dateien in `offk3y/app-eingang` legen | Sie veröffentlichen: `offk3y/app` veröffentlicht nur eine Fassung, deren Offline-Siegel zu jeder einzelnen Datei passt, auch zu `sw.js`. |
| **Übernimmt unser GitHub-Konto** | Diese Prüfung abschalten, `sw.js` austauschen und dem Kurier-Web auf iPhones geänderten Code schicken. Dieser Code kann mitlesen, was danach eingetippt wird | Die schon gespeicherten Chats auf dem iPhone lesen, solange der Online-Server die fremde Datei sieht (siehe Grenze 2). Dasselbe bei der Kurier-App auf Android: Sie prüft das Siegel selbst. Es unbemerkt tun: Der Wächter vergleicht jede Datei und schlägt Alarm. |
| **Netz** (WLAN, Anbieter) | Sehen, dass du OFFK3Y nutzt, außer mit Tor | Inhalte lesen (TLS, darin Ende-zu-Ende-Verschlüsselung) |
| **Filmt den Bildschirm bei einer QR-Übertragung** | Aufnehmen, was gezeigt wird | Es lesen: Nachrichten in den Filmen sind für das empfangende Gerät verschlüsselt. Update-Filme enthalten nur öffentlichen Code. |
| **Stiehlt ein entsperrtes Kurier-Handy** | Die Chats des Kuriers lesen | Etwas lesen, das nur auf dem OFFK3Y-Gerät liegt. Den privaten Schlüssel des Kuriers vom Handy kopieren: Die Android-App (ab A45) hält ihn in der gesicherten Hardware des Handys oder mit einem Schlüssel daraus verschlüsselt, auf dem iPhone sichert ihn der Browser mit einem Schlüssel aus Apples Schlüsselbund. Im PC-Browser gäbe es diesen Schutz nicht, darum startet der Kurier dort seit V 1.131 nicht mehr. Diese Sperre schützt normale Nutzer: Wer das Programm auf dem eigenen Rechner verändert, kann sie für sich umgehen. |
| **Stiehlt ein gesperrtes Kurier-Handy** | Den Kurz-Code raten | Weit kommen: 10 Fehlversuche insgesamt (Kurz-Code und Sicherheitswort zusammen) löschen die Daten des Kuriers, dazwischen wachsende Wartezeiten. |
| **Stiehlt ein OFFK3Y-Gerät** | Muster ausprobieren | Weit kommen: der Tresor ist mit einem Muster aus mindestens 20 Kästchen plus Kurz-Code verschlüsselt. Fehlversuche sperren. Ein Notfall-Muster löscht die Chats. |
| **Übernimmt den Übergabe-Rechner** | Die QR-Filme sehen (verschlüsselt) | Etwas unterschreiben. Der Übergabe-Rechner hat keine Schlüssel. |
| **Übernimmt den Offline-Server** | Alles, was der Offline-Server kann, denn er ist der Vertrauensanker | Es aus der Ferne tun: der Offline-Server hat kein Netz. Sein Programm wird vor jedem Start gegen eine Prüfsummenliste geprüft. |
| **Setzt sich an den Offline-Server** (vor Ort) | Den laufenden QR-Film sehen | Daran arbeiten: Solange der Film im Vollbild läuft, sperrt der Offline-Server die Werkstatt selbst. Wer den Film verlässt, wird nach einer PIN gefragt (mindestens 6 Zeichen, nach 5 Fehlversuchen 5 Minuten Wartezeit). Neuer Tab, Browser schließen oder Task-Manager ändern nichts, denn die Sperre sitzt im Server-Programm. Ein Neustart verlangt das Admin-Passwort, und alle Schlüssel liegen nur damit verschlüsselt vor (PBKDF2, 600.000 Runden). |

## Bekannte Grenzen

1. **Erster Start von Kurier-Web.** Der allererste Seitenaufruf, bevor der Service Worker installiert ist, kommt ungeprüft aus dem Netz. Darum: zum Home-Bildschirm hinzufügen, ganz schließen, neu öffnen. Die Kurier-App hat diese Lücke nicht.
2. **`sw.js` kann sich nicht selbst prüfen.** Ein geändertes `sw.js` könnte die Prüfung auslassen. Darum veröffentlicht `offk3y/app` nur Fassungen, deren Siegel zu jeder Datei passt, auch zu `sw.js`. Umgehen kann das nur, wer unser GitHub-Konto hat. Der Wächter vergleicht diese Datei zusätzlich in jeder Runde. Seit V 1.135 ist der Tresor-Schlüssel auf dem iPhone geteilt: Eine Hälfte liegt beim Online-Server (`anteil_*` in `tagescode.py`). Vor jeder Herausgabe holt der Server `sw.js` selbst aus dem Code-Haus und vergleicht es mit der Offline-Unterschrift, zusätzlich alle 30 Sekunden. Eine fremde Datei sperrt alle bis dahin angelegten Hälften dauerhaft, auch wenn die echte zurückgelegt wird. Meldet der Browser ein neues `sw.js`, nimmt der Kurier die offene Sitzung aus dem Sitzungsspeicher, bevor diese Datei laufen kann, und prüft sie dann. Was bleibt: Bemerken weder Server noch Handy die fremde Datei, wird die Hälfte herausgegeben. Ein fremdes Programm kann eigene Eingabefelder zeigen. Preis: Nach einem Kaltstart öffnen sich die Chats auf dem iPhone nur mit Verbindung zum Server.
3. **Gezielte Auslieferung.** Bekommt nur ein einzelner Nutzer geänderte Dateien, sieht ein Wächter das nicht. Tor und die besiegelte Kurier-App helfen, schließen das bei Kurier-Web aber nicht ganz.
4. **Homepage.** Browser können eine normale Webseite nicht gegen eine Unterschrift prüfen. Änderungen werden vom Wächter erkannt (innerhalb etwa 30 Minuten), nicht verhindert.
5. **Ohne Tor** (zum Beispiel Kurier-Web auf dem iPhone) sieht der Online-Server IP-Adressen. Er könnte so über Zeiten verknüpfen, wer wem schreibt. Mit der Kurier-App (Tor eingebaut) geht das nicht.
6. **Wächter-Alarme sind nicht unterschrieben.** Ein Fremder kann höchstens einen Fehlalarm alle 30 Minuten auslösen.
7. **iOS 15**: die Content Security Policy enthält `'unsafe-eval'` für den QR-Leser auf alten iPhones.
8. **Push-Mitteilungen** auf iPhones laufen über Apples Push-Dienst. Apple sieht, dass eine Mitteilung gesendet wurde, nicht ihren Inhalt.

## Nicht Teil dieses Modells

Schadsoftware mit Root-Rechten auf einem Handy, ein Ausbruch aus der iOS-Sandbox und körperlicher Zwang gegen den Nutzer (dafür gibt es den Notfall-Code).
