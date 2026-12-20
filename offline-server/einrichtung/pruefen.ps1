$ErrorActionPreference = "Continue"
$Ziel = "C:\OffKey-Werkstatt"
$fehler = 0
function Gut($t) { Write-Host "     OK  $t" -ForegroundColor Green }
function Schlecht($t) { Write-Host "     !!  $t" -ForegroundColor Red; $script:fehler++ }
function Info($t) { Write-Host "     ..  $t" }

Write-Host ""
Write-Host "  >> PRUEFUNG OFFLINE-LAPTOP  ($(Get-Date -Format 'dd.MM.yyyy HH:mm'))" -ForegroundColor Yellow

$an = @(Get-NetAdapter -ErrorAction SilentlyContinue | Where-Object { $_.Status -ne "Disabled" -and $_.Status -ne "Not Present" })
if ($an.Count -eq 0) { Gut "alle Netzwerk-Adapter aus" }
else {
  foreach ($a in $an) {
    $wlan = $a.PhysicalMediaType -like "*802.11*"
    if ($wlan) { Info "WLAN ist AN: $($a.Name) - nur erlaubt mit dem Offline-Router (danach 'WLAN AUS')" }
    else { Schlecht "Adapter an: $($a.Name) ($($a.InterfaceDescription))" }
  }
}
$nw = Get-ScheduledTask -TaskName "OFFK3Y Netz-Waechter" -ErrorAction SilentlyContinue
if (-not $nw) { Schlecht "Netz-Waechter fehlt - 2 - EINRICHTEN nochmal starten" }
else {
  $arg = [string]$nw.Actions[0].Arguments; $datei = if ($arg -match '-File "([^"]+)"') { $Matches[1] } else { "" }   # auch pruefen, ob der Waechter seine Datei findet
  if ($datei -and (Test-Path -LiteralPath $datei)) { Gut "Netz-Waechter aktiv (alle 5 Min. + bei jedem Start)" } else { Schlecht "Netz-Waechter findet seine Datei nicht - 2 - EINRICHTEN nochmal starten" }
}
$bt = @(Get-PnpDevice -Class Bluetooth -PresentOnly -ErrorAction SilentlyContinue | Where-Object { $_.Status -eq "OK" })
if ($bt.Count -eq 0) { Gut "Bluetooth aus" } else { Schlecht "Bluetooth noch an: $(($bt | ForEach-Object FriendlyName) -join ', ')" }
foreach ($p in @(Get-NetFirewallProfile -ErrorAction SilentlyContinue)) {
  if ($p.Enabled -and $p.DefaultOutboundAction -eq "Block" -and $p.DefaultInboundAction -eq "Block") { Gut "Firewall $($p.Name): rein + raus gesperrt" }
  else { Schlecht "Firewall $($p.Name): nicht dicht (an=$($p.Enabled), raus=$($p.DefaultOutboundAction), rein=$($p.DefaultInboundAction))" }
}
$draussen = $false
foreach ($adr in @(@("1.1.1.1", 443), @("8.8.8.8", 53), @("9.9.9.9", 443))) {
  $c = New-Object System.Net.Sockets.TcpClient
  try { $t = $c.BeginConnect($adr[0], $adr[1], $null, $null); if ($t.AsyncWaitHandle.WaitOne(3000) -and $c.Connected) { $draussen = $true } } catch { }
  finally { $c.Close() }
}
if ($draussen) { Schlecht "VERBINDUNG INS INTERNET MOEGLICH - sofort 'WLAN AUS' und pruefen lassen!" } else { Gut "kein Weg ins Internet (Test zu 3 Adressen gescheitert - richtig so)" }
$cam = @(Get-PnpDevice -PresentOnly -ErrorAction SilentlyContinue | Where-Object { $_.Status -eq "OK" -and ($_.Class -eq "Camera" -or ($_.Class -eq "Image" -and $_.FriendlyName -match "cam|kamera")) })
if ($cam.Count -gt 0) { Gut "Webcam da: $(($cam | ForEach-Object FriendlyName) -join ', ')" } else { Schlecht "keine Webcam gefunden (wird fuer den Rueckfilm gebraucht)" }
if ((Test-Path "$Ziel\server.py") -and (Test-Path "$Ziel\python\python.exe")) { Gut "Programm da ($Ziel)" } else { Schlecht "Programm fehlt in $Ziel" }
$st = Join-Path $Ziel "programm_stand.txt"
if (Test-Path $st) { Info "Programm-Stand: $((Get-Content -LiteralPath $st -TotalCount 1))" }
if (Test-Path "$Ziel\daten\tresor.json") { Gut "Tresor vorhanden" } else { Info "noch kein Tresor (legst du selbst an)" }
if (Test-Path "C:\OffKey") { Schlecht "C:\OffKey liegt auf diesem Rechner - das ist NICHT der Offline-Laptop?" }

Write-Host ""
if ($fehler -eq 0) { Write-Host "  PRUEFUNG: ALLES OK" -ForegroundColor Green; exit 0 }
Write-Host "  PRUEFUNG: $fehler PUNKT(E) ROT - Foto machen" -ForegroundColor Red
exit 2
