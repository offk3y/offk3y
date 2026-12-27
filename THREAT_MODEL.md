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
| **Takes over our GitHub account** | Change the code house and this repository | Get changed code accepted by the courier without the offline seal. The watchdog raises an alarm. |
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
2. **`sw.js` cannot check itself.** A changed `sw.js` could skip the check. The watchdog guards this file in every round.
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
| **Übernimmt unser GitHub-Konto** | Code-Haus und dieses Repository ändern | Geänderten Code ohne das Offline-Siegel in den Kurier bringen. Der Wächter schlägt Alarm. |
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
2. **`sw.js` kann sich nicht selbst prüfen.** Ein geändertes `sw.js` könnte die Prüfung auslassen. Der Wächter bewacht diese Datei in jeder Runde.
3. **Gezielte Auslieferung.** Bekommt nur ein einzelner Nutzer geänderte Dateien, sieht ein Wächter das nicht. Tor und die besiegelte Kurier-App helfen, schließen das bei Kurier-Web aber nicht ganz.
4. **Homepage.** Browser können eine normale Webseite nicht gegen eine Unterschrift prüfen. Änderungen werden vom Wächter erkannt (innerhalb etwa 30 Minuten), nicht verhindert.
5. **Ohne Tor** (zum Beispiel Kurier-Web auf dem iPhone) sieht der Online-Server IP-Adressen. Er könnte so über Zeiten verknüpfen, wer wem schreibt. Mit der Kurier-App (Tor eingebaut) geht das nicht.
6. **Wächter-Alarme sind nicht unterschrieben.** Ein Fremder kann höchstens einen Fehlalarm alle 30 Minuten auslösen.
7. **iOS 15**: die Content Security Policy enthält `'unsafe-eval'` für den QR-Leser auf alten iPhones.
8. **Push-Mitteilungen** auf iPhones laufen über Apples Push-Dienst. Apple sieht, dass eine Mitteilung gesendet wurde, nicht ihren Inhalt.

## Nicht Teil dieses Modells

Schadsoftware mit Root-Rechten auf einem Handy, ein Ausbruch aus der iOS-Sandbox und körperlicher Zwang gegen den Nutzer (dafür gibt es den Notfall-Code).
