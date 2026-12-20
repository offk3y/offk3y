# Security policy

We publish the code so that anyone can check it. Reports are welcome, including small ones.

*Deutsch weiter unten.*

## How to report

- E-mail: **offk3y@proton.me** (Proton has an onion address. A Proton mailbox reached over Tor gives you end-to-end encryption and hides where you write from.)
- Or GitHub: *Security → Report a vulnerability* (private).

Please include what you found, how to reproduce it, and what an attacker gains. We confirm receipt within 7 days and keep you informed. Please give us 90 days before publishing, or less if we have fixed it earlier. With your consent we name you in the release notes.

## In scope

- Everything in this repository: courier (courier app, courier web, online server), codec, offline apps, offline server, handover computer, watchdog.
- The protocol and the cryptography: envelopes, day codes, ID cards, the seal (`siegel.txt`), QR films, setup and update procedure.
- Your **own** test accounts on `https://offk3y.de` and the code house `https://offk3y.github.io/app/`.

## Out of scope / not allowed

- Infrastructure of our providers (hosting, GitHub, Apple, Google). Please report problems there to the provider.
- Denial of service, load tests and flooding, including mass registrations and spam to other users.
- Accounts, messages or devices of **other people**. Do not access or try to decrypt real users' data. Use only your own test setup.
- Social engineering, phishing, physical attacks on people or premises.
- Findings that need an already compromised phone or OFFK3Y device (for example root access or a broken iOS sandbox). We still want to hear about them, but they are not vulnerabilities of OFFK3Y.

## Good-faith research

If you act in good faith, stay within this scope, do not harm users, and give us time to fix the issue, we treat your research as authorised and will not take legal action against you because of it. This statement cannot cover third parties such as our providers.

## Known limits

See `THREAT_MODEL.md`. Points listed there as known limits are not new findings, but better solutions are welcome.

---

# Sicherheitsrichtlinie (Deutsch)

Wir veröffentlichen den Code, damit jeder ihn prüfen kann. Meldungen sind willkommen, auch kleine.

## So meldest du

- E-Mail: **offk3y@proton.me** (Proton hat eine Onion-Adresse. Über Tor und mit einem Proton-Postfach ist die Mail Ende-zu-Ende verschlüsselt und verrät nicht, von wo du schreibst.)
- Oder GitHub: *Security → Report a vulnerability* (privat).

Bitte schreib, was du gefunden hast, wie man es nachstellt und was ein Angreifer davon hat. Wir bestätigen den Eingang innerhalb von 7 Tagen und halten dich auf dem Laufenden. Bitte gib uns 90 Tage vor einer Veröffentlichung, oder weniger, wenn wir es früher behoben haben. Wenn du willst, nennen wir dich in den Versionshinweisen.

## Dazu gehört

- Alles in diesem Repository: Kurier (Kurier-App, Kurier-Web, Online-Server), Codec, Offline-Apps, Offline-Server, Übergabe-Rechner, Wächter.
- Protokoll und Kryptografie: Umschläge, Tagescodes, Ausweise, Siegel (`siegel.txt`), QR-Filme, Einrichtung und Update-Weg.
- Deine **eigenen** Test-Zugänge auf `https://offk3y.de` und im Code-Haus `https://offk3y.github.io/app/`.

## Nicht dazu gehört / nicht erlaubt

- Technik unserer Anbieter (Hosting, GitHub, Apple, Google). Probleme dort bitte dem Anbieter melden.
- Lahmlegen, Lasttests und Fluten, auch Massen-Anmeldungen und Spam an andere Nutzer.
- Zugänge, Nachrichten oder Geräte **anderer Menschen**. Greif nicht auf echte Nutzerdaten zu und versuch nicht, sie zu entschlüsseln. Nur mit deinem eigenen Testaufbau.
- Social Engineering, Phishing, körperliche Angriffe auf Menschen oder Räume.
- Funde, die ein schon übernommenes Handy oder OFFK3Y-Gerät voraussetzen (zum Beispiel Root-Zugriff oder eine gebrochene iOS-Sandbox). Wir wollen trotzdem davon hören, aber das sind keine Schwachstellen von OFFK3Y.

## Forschung in gutem Glauben

Wer in gutem Glauben handelt, in diesem Rahmen bleibt, Nutzern nicht schadet und uns Zeit zum Beheben gibt, dessen Forschung sehen wir als erlaubt an, und wir gehen deswegen nicht rechtlich gegen ihn vor. Für Dritte wie unsere Anbieter können wir das nicht erklären.

## Bekannte Grenzen

Siehe `THREAT_MODEL.md`. Was dort als bekannte Grenze steht, ist kein neuer Fund, bessere Lösungen sind aber willkommen.
