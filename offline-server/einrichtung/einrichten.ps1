param([string]$Quelle = "", [switch]$Trockenlauf)

$ErrorActionPreference = "Continue"
$Ziel = "C:\OffKey-Werkstatt"
$Hier = Split-Path -Parent $MyInvocation.MyCommand.Path
$script:Warnungen = @()

function Schritt($t) { Write-Host ""; Write-Host "  >> $t" -ForegroundColor Yellow }
function Gut($t) { Write-Host "     OK  $t" -ForegroundColor Green }
function Warnung($t) { Write-Host "     !!  $t" -ForegroundColor Red; $script:Warnungen += $t }
function Ende($code) { Write-Host ""; exit $code }

Write-Host ""
Write-Host "  ==============================================================" -ForegroundColor Cyan
Write-Host "   OFFK3Y - OFFLINE-LAPTOP EINRICHTEN" -ForegroundColor Cyan
Write-Host "  ==============================================================" -ForegroundColor Cyan

if (Test-Path "C:\OffKey\server.py") {
  Write-Host ""
  Write-Host "  HALT: Auf diesem Rechner liegt C:\OffKey - das ist der ARBEITS-PC (online)." -ForegroundColor Red
  Write-Host "  Diese Einrichtung gehoert NUR auf den frisch zurueckgesetzten Offline-Laptop. Nichts wurde geaendert." -ForegroundColor Red
  Ende 1
}
$q = $null
if ($Quelle) { $q = Resolve-Path -LiteralPath $Quelle -ErrorAction SilentlyContinue }
if (-not $q -or -not (Test-Path (Join-Path $q.Path "server.py")) -or (-not (Test-Path (Join-Path $q.Path "python\python.exe")) -and -not (Test-Path (Join-Path $Ziel "python\python.exe")))) {
  Write-Host ""
  Write-Host "  HALT: Der Programm-Ordner 'offline' wurde nicht gefunden (gesucht: $Quelle)." -ForegroundColor Red
  Write-Host "  Er muss auf demselben Laufwerk neben dem Ordner OFFLINE-LAPTOP liegen. Nichts wurde geaendert." -ForegroundColor Red
  Ende 1
}
$Quelle = $q.Path
Gut "Programm gefunden: $Quelle"
if (Test-Path (Join-Path $Quelle "daten")) { Warnung "Auf dem Stick liegt ein Ordner 'daten' - er wird NICHT kopiert (Tresor nur am Offline-Laptop anlegen)." }
$tresorDa = Test-Path (Join-Path $Ziel "daten\tresor.json")
if ($tresorDa) { Gut "Auf diesem Laptop gibt es schon einen Tresor - er bleibt unberuehrt, nur das Programm wird erneuert." }

if ($Trockenlauf) { Write-Host ""; Write-Host "  TROCKENLAUF: Pruefungen bestanden, es wurde nichts geaendert."; Ende 0 }

Schritt "1/6  Netz abschalten (alle Netzwerk-Adapter, Bluetooth, gespeicherte WLANs)"
try { netsh wlan delete profile name=* | Out-Null; Gut "gespeicherte WLANs geloescht" } catch { Warnung "WLAN-Liste nicht geloescht: $_" }
netsh wlan add filter permission=denyall networktype=infrastructure | Out-Null
netsh wlan add filter permission=denyall networktype=adhoc | Out-Null
Gut "WLAN-Sperrliste: alle WLANs verboten (auch Windows zeigt keine mehr an)"
foreach ($a in @(Get-NetAdapter -ErrorAction SilentlyContinue)) {
  try { Disable-NetAdapter -Name $a.Name -Confirm:$false -ErrorAction Stop; Gut "aus: $($a.Name) ($($a.InterfaceDescription))" }
  catch { Warnung "Adapter nicht abgeschaltet: $($a.Name) - $_" }
}
foreach ($b in @(Get-PnpDevice -Class Bluetooth -PresentOnly -ErrorAction SilentlyContinue | Where-Object { $_.Status -eq "OK" })) {
  try { Disable-PnpDevice -InstanceId $b.InstanceId -Confirm:$false -ErrorAction Stop; Gut "Bluetooth aus: $($b.FriendlyName)" }
  catch { Warnung "Bluetooth-Teil nicht abgeschaltet: $($b.FriendlyName)" }
}

Schritt "2/6  Firewall: nichts darf nach aussen, herein nur die Werkstatt im eigenen WLAN"
try {
  Set-NetFirewallProfile -Profile Domain, Private, Public -Enabled True -DefaultInboundAction Block -DefaultOutboundAction Block -NotifyOnListen False -ErrorAction Stop
  Gut "alle Profile: rein = gesperrt, raus = gesperrt"
} catch { Warnung "Firewall-Grundeinstellung fehlgeschlagen: $_" }
$bleibtRaus = @("CoreNet-DHCP-Out", "CoreNet-DHCPV6-Out", "CoreNet-ICMP6-NDS-Out", "CoreNet-ICMP6-NDA-Out")
$bleibtRein = @("CoreNet-DHCP-In", "CoreNet-DHCPV6-In", "CoreNet-ICMP6-NDS-In", "CoreNet-ICMP6-NDA-In")
$aus = 0
foreach ($r in @(Get-NetFirewallRule -Enabled True -Action Allow -ErrorAction SilentlyContinue)) {
  if ($r.Name -like "OFFK3Y-*") { continue }
  if ($r.Direction -eq "Outbound" -and $bleibtRaus -contains $r.Name) { continue }
  if ($r.Direction -eq "Inbound" -and $bleibtRein -contains $r.Name) { continue }
  try { Disable-NetFirewallRule -Name $r.Name -ErrorAction Stop; $aus++ } catch { }
}
Gut "$aus Windows-Ausnahmen abgeschaltet"
Get-NetFirewallRule -Name "OFFK3Y-*" -ErrorAction SilentlyContinue | Remove-NetFirewallRule -ErrorAction SilentlyContinue
try {
  New-NetFirewallRule -Name "OFFK3Y-Werkstatt-ein" -DisplayName "OFFK3Y Werkstatt (nur Geraete im eigenen WLAN)" -Direction Inbound -Action Allow `
    -Protocol TCP -LocalPort "8280", "8643-8660" -RemoteAddress LocalSubnet -Program (Join-Path $Ziel "python\python.exe") -Profile Any -ErrorAction Stop | Out-Null
  Gut "Ausnahme: OFFK3Y-Geraete im eigenen WLAN duerfen die Werkstatt erreichen (Ports 8280, 8643-8660)"
} catch { Warnung "Werkstatt-Ausnahme nicht angelegt: $_" }

Schritt "3/6  Strom: nie schlafen (Netzteil + Akku), Deckel zu = nichts tun"
powercfg /change monitor-timeout-ac 0 | Out-Null
powercfg /change standby-timeout-ac 0 | Out-Null
powercfg /change hibernate-timeout-ac 0 | Out-Null
powercfg /change monitor-timeout-dc 0 | Out-Null
powercfg /change standby-timeout-dc 0 | Out-Null
powercfg /change hibernate-timeout-dc 0 | Out-Null
powercfg /setdcvalueindex SCHEME_CURRENT SUB_BUTTONS LIDACTION 0 | Out-Null
powercfg /setacvalueindex SCHEME_CURRENT SUB_BUTTONS LIDACTION 0 | Out-Null
powercfg /setactive SCHEME_CURRENT | Out-Null
Gut "Bildschirm, Standby und Ruhezustand: nie (Netzteil UND Akku)"

Schritt "4/6  AutoPlay und Fernzugriff abschalten"
try {
  $p = "HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Policies\Explorer"
  if (-not (Test-Path $p)) { New-Item -Path $p -Force | Out-Null }
  Set-ItemProperty -Path $p -Name "NoDriveTypeAutoRun" -Value 255 -Type DWord
  Set-ItemProperty -Path $p -Name "NoAutorun" -Value 1 -Type DWord
  Gut "AutoPlay aus (ein Stick startet nie etwas von selbst)"
} catch { Warnung "AutoPlay nicht abgeschaltet: $_" }
try {
  Set-ItemProperty -Path "HKLM:\SYSTEM\CurrentControlSet\Control\Remote Assistance" -Name "fAllowToGetHelp" -Value 0 -Type DWord -ErrorAction Stop
  Set-ItemProperty -Path "HKLM:\SYSTEM\CurrentControlSet\Control\Terminal Server" -Name "fDenyTSConnections" -Value 1 -Type DWord -ErrorAction Stop
  Gut "Remoteunterstuetzung und Remotedesktop aus"
} catch { Warnung "Fernzugriff nicht abgeschaltet: $_" }

Schritt "5/6  Programm nach $Ziel kopieren (Ordner 'daten' = Tresor wird nie kopiert)"
$liste = Join-Path $Quelle "PRUEFSUMMEN.txt"
if (-not (Test-Path -LiteralPath $liste)) { Warnung "PRUEFSUMMEN.txt fehlt auf dem Stick - NICHTS kopiert"; Ende 2 }
$altListe = Join-Path $Ziel "PRUEFSUMMEN.txt"
$alt = @{}
if (Test-Path -LiteralPath $altListe) {
  foreach ($z in Get-Content -LiteralPath $altListe -Encoding UTF8) { if ($z -match '^([0-9a-f]{64}) (.+)$') { $alt[$Matches[2].Trim().ToLower()] = $Matches[1] } }
}
$neuListe = @{}
foreach ($z in Get-Content -LiteralPath $liste -Encoding UTF8) { if ($z -match '^([0-9a-f]{64}) (.+)$') { $neuListe[$Matches[2].Trim().ToLower()] = @($Matches[1], $Matches[2].Trim()) } }
$geaendert = @(); $neuDazu = @(); $wegfall = @()
foreach ($k in $neuListe.Keys) {
  if ($k.StartsWith("python")) { continue }
  if (-not $alt.ContainsKey($k)) { $neuDazu += $neuListe[$k][1] } elseif ($alt[$k] -ne $neuListe[$k][0]) { $geaendert += $neuListe[$k][1] }
}
foreach ($k in $alt.Keys) { if (-not $k.StartsWith("python") -and -not $neuListe.ContainsKey($k)) { $wegfall += $k } }
if ($alt.Count -eq 0) {
  Write-Host "     Erstes Einrichten auf diesem Medion - alle $($neuListe.Count) Dateien sind neu." -ForegroundColor Yellow
} else {
  Write-Host ""
  Write-Host "     AENDERUNGEN gegenueber dem letzten Stand auf diesem Medion:" -ForegroundColor Yellow
  if ($geaendert.Count -eq 0 -and $neuDazu.Count -eq 0 -and $wegfall.Count -eq 0) { Write-Host "       keine" -ForegroundColor Yellow }
  foreach ($d in ($geaendert | Sort-Object)) { Write-Host "       geaendert:  $d" -ForegroundColor Yellow }
  foreach ($d in ($neuDazu | Sort-Object)) { Write-Host "       NEU:        $d" -ForegroundColor Yellow }
  foreach ($d in ($wegfall | Sort-Object)) { Write-Host "       faellt weg: $d" -ForegroundColor Yellow }
  Write-Host ""
  $antwort = Read-Host "     Passt das zu dem, was heute geaendert wurde? (J/N)"
  if ($antwort -notmatch '^[jJ]') { Warnung "Aenderungen nicht bestaetigt - NICHTS kopiert"; Ende 2 }
}
New-Item -ItemType Directory -Force -Path $Ziel | Out-Null
$pythonNeu = -not (Test-Path (Join-Path $Ziel "python\python.exe"))
$kopiert = 0; $falsch = 0; $uebersprungen = 0
$laptopOrdner = Split-Path -Parent $Hier
$inListe = @{}
foreach ($z in Get-Content -LiteralPath $liste -Encoding UTF8) {
  if ($z -notmatch '^([0-9a-f]{64}) (.+)$') { continue }
  $h = $Matches[1]; $rel = $Matches[2].Trim()
  $kl = $rel.ToLower()
  $inListe[$kl] = 1
  if ($rel -match '\.\.' -or $rel -match '^[\\/]' -or $rel -match ':' -or $kl.StartsWith("daten\") -or $kl.StartsWith("daten_updates\") -or $kl.StartsWith("_vorher\") -or $kl -match '__pycache__') { $uebersprungen++; continue }
  if ($kl.StartsWith("python\") -and -not $pythonNeu) { continue }
  if ($kl.StartsWith("offline-laptop\")) { $q2 = Join-Path $laptopOrdner $rel.Substring(15) } else { $q2 = Join-Path $Quelle $rel }
  if (-not (Test-Path -LiteralPath $q2)) { Warnung "fehlt auf dem Stick: $rel"; $falsch++; continue }
  if ((Get-FileHash -Algorithm SHA256 -LiteralPath $q2).Hash.ToLower() -ne $h) { Warnung "Pruefsumme passt NICHT (nicht kopiert): $rel"; $falsch++; continue }
  $z2 = Join-Path $Ziel $rel
  New-Item -ItemType Directory -Force -Path (Split-Path -Parent $z2) | Out-Null
  Copy-Item -LiteralPath $q2 -Destination $z2 -Force
  $kopiert++
}
Copy-Item -LiteralPath $liste -Destination (Join-Path $Ziel "PRUEFSUMMEN.txt") -Force
if ($pythonNeu -and -not (Test-Path (Join-Path $Ziel "python\python.exe"))) {
  robocopy (Join-Path $Quelle "python") (Join-Path $Ziel "python") /E /XD __pycache__ /R:1 /W:1 /NFL /NDL /NP /NJH /NJS | Out-Null
}
$pyOrdner = Join-Path $Ziel "python"
$pyListe = Join-Path $Ziel "PYTHON_PRUEFSUMMEN.txt"
if (Test-Path -LiteralPath $pyOrdner) {
  Get-ChildItem -LiteralPath $pyOrdner -Recurse -Force -Directory -Filter "__pycache__" -ErrorAction SilentlyContinue | Remove-Item -Recurse -Force -ErrorAction SilentlyContinue
}
if (-not (Test-Path -LiteralPath $pyListe) -and (Test-Path (Join-Path $pyOrdner "python.exe"))) {
  $pz = @()
  foreach ($d in Get-ChildItem -LiteralPath $pyOrdner -Recurse -Force -File) {
    $relP = $d.FullName.Substring($Ziel.Length + 1)
    if ($relP -match '__pycache__') { continue }
    $pz += ((Get-FileHash -Algorithm SHA256 -LiteralPath $d.FullName).Hash.ToLower() + " " + $relP)
  }
  Set-Content -LiteralPath $pyListe -Value $pz -Encoding UTF8
  Gut "PYTHON_PRUEFSUMMEN.txt angelegt: $($pz.Count) Dateien aus python\ festgehalten (python\ wird nie wieder ersetzt)"
} elseif (Test-Path -LiteralPath $pyListe) {
  Gut "PYTHON_PRUEFSUMMEN.txt vorhanden (bleibt unveraendert)"
} else {
  Warnung "python\python.exe fehlt in $Ziel - PYTHON_PRUEFSUMMEN.txt NICHT angelegt"
}
if ($falsch) { Warnung "$falsch Datei(en) NICHT kopiert (fehlen oder Pruefsumme falsch)" } else { Gut "Programm kopiert: $kopiert Dateien genau nach Liste" }
if ($uebersprungen) { Warnung "$uebersprungen Eintraege der Liste uebersprungen (daten/daten_updates/_vorher/__pycache__ oder ungueltiger Weg)" }
$fremdZiel = Join-Path "C:\OffKey-Fremd" (Get-Date -Format "yyyy-MM-dd_HHmmss")
$soll = @{}
foreach ($z in @(Get-Content -LiteralPath (Join-Path $Ziel "PRUEFSUMMEN.txt") -Encoding UTF8) + @(Get-Content -LiteralPath (Join-Path $Ziel "PYTHON_PRUEFSUMMEN.txt") -Encoding UTF8 -ErrorAction SilentlyContinue)) {
  if ($z -match '^([0-9a-f]{64}) (.+)$') { $soll[$Matches[2].Trim().ToLower()] = 1 }
}
$nFremd = 0
foreach ($d in @(Get-ChildItem -LiteralPath $Ziel -Recurse -Force -File -ErrorAction SilentlyContinue)) {
  $rel = $d.FullName.Substring($Ziel.Length + 1); $k = $rel.ToLower()
  if ($soll.ContainsKey($k) -or @("start_helfer.log", "pruefsummen.txt", "python_pruefsummen.txt") -contains $k) { continue }
  if ($k.StartsWith("daten\") -or $k.StartsWith("daten_updates\") -or $k.StartsWith("offline-laptop\")) { continue }
  if ($k.StartsWith("python\")) { continue }
  $z2 = Join-Path $fremdZiel $rel
  New-Item -ItemType Directory -Force -Path (Split-Path -Parent $z2) | Out-Null
  Move-Item -LiteralPath $d.FullName -Destination $z2 -Force
  $nFremd++
}
Get-ChildItem -LiteralPath $Ziel -Recurse -Force -Directory -Filter "__pycache__" -ErrorAction SilentlyContinue | Remove-Item -Recurse -Force -ErrorAction SilentlyContinue
if ($nFremd) { Warnung "$nFremd fremde Datei(en) aus dem Programmordner nach $fremdZiel verschoben - Foto an Claude" }
$werkzeug = Join-Path $Ziel "offline-laptop"
New-Item -ItemType Directory -Force -Path (Join-Path $werkzeug "_skripte") | Out-Null
$stick = Split-Path -Parent $Hier
foreach ($f in @("3 - PRUEFEN.bat", "WLAN AN - nur Offline-Router.bat", "WLAN AUS.bat", "ANLEITUNG.txt")) {
  if (Test-Path (Join-Path $stick $f)) { Copy-Item -LiteralPath (Join-Path $stick $f) -Destination $werkzeug -Force }
}
foreach ($f in @("pruefen.ps1", "wlan.ps1", "netz_aus.ps1", "programm_pruefen.ps1")) {
  if ($inListe.ContainsKey(("offline-laptop\_skripte\" + $f).ToLower())) { continue }
  Copy-Item -LiteralPath (Join-Path $Hier $f) -Destination (Join-Path $werkzeug "_skripte") -Force
  Warnung "$f steht nicht in PRUEFSUMMEN.txt - ungeprueft kopiert (Stick mit stick_sauber.py neu bauen)"
}
Gut "Pruef- und WLAN-Dateien liegen in $werkzeug"

Schritt "Netz-Waechter: bei jedem Start und alle 5 Minuten alle Netzwerk-Adapter wieder aus"
try {
  $ps = Join-Path (Join-Path $werkzeug "_skripte") "netz_aus.ps1"
  $akt = New-ScheduledTaskAction -Execute "powershell.exe" -Argument ('-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File "' + $ps + '"')
  $t1 = New-ScheduledTaskTrigger -AtStartup
  $t2 = New-ScheduledTaskTrigger -Once -At (Get-Date).AddMinutes(1) -RepetitionInterval (New-TimeSpan -Minutes 5)
  $wer = New-ScheduledTaskPrincipal -UserId "SYSTEM" -LogonType ServiceAccount -RunLevel Highest
  $einst = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -StartWhenAvailable -ExecutionTimeLimit (New-TimeSpan -Minutes 2)
  Register-ScheduledTask -TaskName "OFFK3Y Netz-Waechter" -Action $akt -Trigger @($t1, $t2) -Principal $wer -Settings $einst -Force -ErrorAction Stop | Out-Null
  & $ps
  Gut "Netz-Waechter eingerichtet (Aufgabe 'OFFK3Y Netz-Waechter')"
} catch { Warnung "Netz-Waechter nicht eingerichtet: $_" }

Schritt "6/6  Verknuepfungen auf den Desktop"
$desk = [Environment]::GetFolderPath("Desktop")
$sh = New-Object -ComObject WScript.Shell
$ziele = @(Get-ChildItem -LiteralPath $Ziel -Filter "1 - *.bat") + @(Get-ChildItem -LiteralPath $werkzeug -Filter "*.bat")
foreach ($z in $ziele) {
  $lnk = $sh.CreateShortcut((Join-Path $desk ($z.BaseName + ".lnk")))
  $lnk.TargetPath = $z.FullName
  $lnk.WorkingDirectory = $z.DirectoryName
  $lnk.Save()
  Gut $z.BaseName
}

& (Join-Path $Hier "pruefen.ps1")
$pruefung = $LASTEXITCODE

Write-Host ""
if ($script:Warnungen.Count -eq 0 -and $pruefung -eq 0) {
  Write-Host "  ==============================================================" -ForegroundColor Green
  Write-Host "   FERTIG - der Laptop ist offline und bereit." -ForegroundColor Green
  Write-Host "   Naechster Schritt (nur du): Tresor anlegen - siehe ANLEITUNG.txt" -ForegroundColor Green
  Write-Host "  ==============================================================" -ForegroundColor Green
  Ende 0
}
Write-Host "  Es gab Warnungen - bitte ein Foto von diesem Fenster machen:" -ForegroundColor Red
foreach ($w in $script:Warnungen) { Write-Host "   - $w" -ForegroundColor Red }
Ende 2
